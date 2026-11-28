import {z} from "zod";
import data from "../../i18n/sport-domain-vi.json" with {type:"json"};

export type DomainOption={id:string;label:string};
export type DomainSystem={id:string;version:number;source:"self"|"external-unverified";label:string;disciplines?:string[];formats?:string[];sourceUrl?:string;levels?:{value:number;label:string;help:string}[];min?:number;max?:number;step?:number};
export type DomainMetric={id:string;label:string;min:number;max:number;integer?:boolean;pace?:boolean;pair?:string;disciplines?:string[];requires?:string[]};
export type DomainContext = DomainOption & { options: DomainOption[]; requiresMetric?: string };
export type SportDomain={id:string;label:string;help:string;disciplines:(DomainOption&{formats:DomainOption[]})[];systems:DomainSystem[];metrics:DomainMetric[];contexts:DomainContext[]};
export const sportDomains=data.sports as SportDomain[];
export const domainCopy=data.copy;
export const domainVersion=1;
export const sportDomain=(id:string)=>sportDomains.find(s=>s.id===id);
const slug=z.string().regex(/^[a-z0-9][a-z0-9.-]{0,79}$/);
export const assessmentSchema=z.strictObject({
 version:z.literal(1),sportId:slug,disciplineId:slug,formatId:slug,
 requirement:z.enum(["unknown","any","newcomers","range"]),systemId:slug.optional(),systemVersion:z.literal(1).optional(),
 source:z.enum(["self","external-unverified"]).optional(),min:z.number().finite().optional(),max:z.number().finite().optional(),
 metrics:z.record(z.string().regex(/^[a-z][a-zA-Z0-9]{0,31}$/),z.number().finite()).default({}),context:z.record(slug,slug).default({}),
 purpose:z.enum(["social","practice","competition"]).optional(),
}).superRefine((value,ctx)=>{
 const fail=()=>ctx.addIssue({code:"custom",message:domainCopy.invalid});
 const domain=sportDomain(value.sportId),discipline=domain?.disciplines.find(d=>d.id===value.disciplineId);
 if(!domain||!discipline?.formats.some(f=>f.id===value.formatId)){fail();return;}
 const system=domain.systems.find(s=>s.id===value.systemId);
 if(value.systemId){
  if(!system||value.source!==system.source||value.systemVersion!==system.version
   ||system.disciplines&&!system.disciplines.includes(value.disciplineId)||system.formats&&!system.formats.includes(value.formatId)){fail();return;}
 }else if(value.source!==undefined||value.systemVersion!==undefined)fail();
 if(value.requirement==="range"){
  if(!system||value.min===undefined||value.max===undefined||value.min>value.max){fail();return;}
  for(const rating of [value.min,value.max]){
   if(system.levels?!system.levels.some(l=>l.value===rating):rating<(system.min??0)||rating>(system.max??0)||Math.abs((rating-(system.min??0))/(system.step??1)-Math.round((rating-(system.min??0))/(system.step??1)))>0.00001)fail();
  }
 }else if(value.min!==undefined||value.max!==undefined)fail();
 for(const [key,metricValue]of Object.entries(value.metrics)){
  const metric=domain.metrics.find(m=>m.id===key);
  if(!metric||metricValue<metric.min||metricValue>metric.max||metric.integer&&!Number.isInteger(metricValue)||metric.pace&&!Number.isInteger(metricValue)||metric.disciplines&&!metric.disciplines.includes(value.disciplineId)){fail();continue;}
  if(metric.pair&&(value.metrics[metric.pair]===undefined||(key.endsWith("Min")&&metricValue>value.metrics[metric.pair])))fail();
  if(metric.requires?.some(required=>value.metrics[required]===undefined))fail();
 }
 for(const [key,context]of Object.entries(value.context)){
  const spec=domain.contexts.find(c=>c.id===key);
  if(!spec?.options.some(o=>o.id===context)||spec.requiresMetric&&value.metrics[spec.requiresMetric]===undefined)fail();
 }
});
export type SportAssessment=z.infer<typeof assessmentSchema>;
export type SportDomainFilter={assessment:SportAssessment;includeUnclassified:boolean};
export const domainFilterSchema=z.strictObject({assessment:assessmentSchema,includeUnclassified:z.boolean()});
export function parseAssessment(value:unknown,sportId:string,kind:"game"|"profile"="game"){
 const parsed=assessmentSchema.safeParse(value);
 return parsed.success&&parsed.data.sportId===sportId&&(kind==="game"||!["any","newcomers"].includes(parsed.data.requirement))?parsed.data:null;
}
export function emptyAssessment(sportId:string,kind:"game"|"profile"="game"):SportAssessment{
 const discipline = sportDomain(sportId)?.disciplines[0];
 const format = discipline?.formats[0];
 if (!discipline || !format) throw new Error("Sport has no assessment definition: " + sportId);
 return {version:1,sportId,disciplineId:discipline.id,formatId:format.id,requirement:kind==="game"?"any":"unknown",metrics:{},context:{}};
}
export function assessmentClassified(value:SportAssessment,filter:SportAssessment){
 return value.sportId===filter.sportId&&value.version===filter.version&&value.disciplineId===filter.disciplineId&&value.formatId===filter.formatId&&(!filter.systemId||value.systemId===filter.systemId&&value.systemVersion===filter.systemVersion&&value.source===filter.source&&value.requirement==="range");
}
export function isMinimumMetric(key: string) {
 return key === "caromAverage" || key === "sampleGames";
}
export function matchesAssessment(value:SportAssessment|null|undefined,filter:SportDomainFilter){
 const wanted=filter.assessment;
 if(!value)return filter.includeUnclassified;
 if(value.sportId!==wanted.sportId||value.version!==wanted.version||value.disciplineId!==wanted.disciplineId||value.formatId!==wanted.formatId)return false;
 if(wanted.systemId&&value.requirement!=="any"){
  if(value.requirement==="unknown"){
   if(!filter.includeUnclassified||value.systemId&&(value.systemId!==wanted.systemId||value.systemVersion!==wanted.systemVersion||value.source!==wanted.source))return false;
  }
  else if(!assessmentClassified(value,wanted))return false;
 }
 if(wanted.requirement==="range"&&value.requirement!=="any"&&!(value.requirement==="unknown"&&filter.includeUnclassified)&&(value.min===undefined||value.max===undefined||value.max<wanted.min!||value.min>wanted.max!))return false;
 for(const [key,metric]of Object.entries(wanted.metrics)){
  const actual=value.metrics[key];if(actual===undefined)return false;
  if(key.endsWith("Min")){const max=value.metrics[key.slice(0,-3)+"Max"];if(max===undefined||max<metric)return false;}
  else if(key.endsWith("Max")){const min=value.metrics[key.slice(0,-3)+"Min"];if(min===undefined||min>metric)return false;}
  else if(isMinimumMetric(key)?actual<metric:actual>metric)return false;
 }
 return Object.entries(wanted.context).every(([key,context])=>value.context[key]===context)&&(!wanted.purpose||value.purpose===wanted.purpose);
}
export function parsePace(value:string){const match=/^(\d{1,2}):([0-5]\d)$/.exec(value);return match?Number(match[1])*60+Number(match[2]):NaN;}
export function formatPace(value:number){return `${Math.floor(value/60)}:${String(value%60).padStart(2,"0")}`;}
export function assessmentFacts(value:SportAssessment,compact=false){
 const domain=sportDomain(value.sportId);if(!domain)return [];
 const system=domain.systems.find(s=>s.id===value.systemId),discipline=domain.disciplines.find(d=>d.id===value.disciplineId);
 const level=(n:number)=>system?.levels?.find(l=>l.value===n)?.label??String(n);
 const result=[discipline?.formats.find(f=>f.id===value.formatId)?.label??value.formatId];
 if(value.requirement==="range")result.push(`${level(value.min!)}${value.max!==value.min?" – "+level(value.max!):""} · ${compact?system?.label.replace(/\s+v\d+\b/g,""):system?.label}`);
 else result.push(value.systemId&&value.requirement==="unknown"?domainCopy.nr:domainCopy[value.requirement]);
 const metrics:string[]=[];
 if(value.metrics.distanceKm!==undefined)metrics.push(`${value.metrics.distanceKm} km`);
 if(value.metrics.distanceM!==undefined)metrics.push(`${value.metrics.distanceM} m`);
 if(value.metrics.paceMin!==undefined&&value.metrics.paceMax!==undefined)metrics.push(`Pace ${formatPace(value.metrics.paceMin)}–${formatPace(value.metrics.paceMax)}/km`);
 if(value.metrics.speedMin!==undefined&&value.metrics.speedMax!==undefined)metrics.push(`${value.metrics.speedMin}–${value.metrics.speedMax} km/h`);
 if(value.metrics.swimPaceMin!==undefined&&value.metrics.swimPaceMax!==undefined)metrics.push(`Pace ${formatPace(value.metrics.swimPaceMin)}–${formatPace(value.metrics.swimPaceMax)}/100m`);
 for(const metric of domain.metrics.filter(m=>["caromAverage","sampleGames"].includes(m.id))){const n=value.metrics[metric.id];if(n!==undefined)metrics.push(`${data.copy[metric.label as keyof typeof data.copy]??metric.label}: ${n}`);}
 if(metrics.length)result.push(metrics.join(" · "));
 for(const context of domain.contexts){const option=context.options.find(o=>o.id===value.context[context.id]);if(option)result.push(`${context.label}: ${option.label}`);}
 if(value.purpose)result.push(domainCopy[value.purpose]);return result;
}
