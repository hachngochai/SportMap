import {z} from "zod";
import {isMinimumMetric,sportDomain,domainCopy,formatPace,type SportAssessment} from "./sport-domain.ts";
import type {SessionBrief} from "./session-brief";
import {matchesPickleballPlan,pickleballSearchFilter} from "./pickleball/search.ts";
import {formatDupr} from "./pickleball/plan.ts";
import {pickleballV5Vi} from "../../i18n/pickleball-v5-vi.ts";
import { discoveryV2Vi } from "../../i18n/discovery-v2-vi.ts";
import { matchesRunningMetrics } from "./running/plan.ts";
import { matchesCyclingMetrics } from "./cycling/plan.ts";
import { matchesSwimmingMetrics } from "./swimming/plan.ts";
import { recruitmentPosition, searchableCapacity, type PositionCapacity } from "./positions.ts";

// A record's complete assessment is never a search form's initial value.
// DUPR singles and doubles are separate ratings. Shared self-assessment systems
// use an explicit OR over valid formats in the same discipline, not a wildcard.
export const formatScopedRatingSystems=["dupr.entered"] as const;
export const requiresRatingFormat=(id:string)=>formatScopedRatingSystems.some(value=>value===id);
const enduranceLabels: Partial<Record<string, string>> = {
  running: discoveryV2Vi.metrics, cycling: discoveryV2Vi.cyclingMetrics, swimming: discoveryV2Vi.swimmingMetrics,
};
export const enduranceSearchLabel = (sportId: string) => enduranceLabels[sportId];
const id=z.string().regex(/^[a-z0-9][a-z0-9.-]{0,79}$/);
export const searchCriteriaSchema=z.strictObject({
 version:z.literal(2),sportId:id,disciplineId:id.optional(),formatIds:z.array(id).min(1).max(8).optional(),
 level:z.strictObject({systemId:id,systemVersion:z.literal(1),source:z.enum(["self","external-unverified"]),min:z.number().finite(),max:z.number().finite()}).optional(),
 metrics:z.record(z.string(),z.number().finite()).optional(),context:z.record(id,id).optional(),
 purpose:z.enum(["social","practice","competition"]).optional(),includeUnclassified:z.boolean().optional(),
 pickleball:pickleballSearchFilter.optional(),
}).superRefine((value,ctx)=>{
 const fail=(path:string)=>ctx.addIssue({code:"custom",path:[path],message:"invalid_search_criteria"});
 const domain=sportDomain(value.sportId);if(!domain){fail("sportId");return;}
 const discipline=value.disciplineId?domain.disciplines.find(d=>d.id===value.disciplineId):undefined;
 if(value.disciplineId&&!discipline)fail("disciplineId");
 const disciplines=discipline?[discipline]:domain.disciplines;
 if(value.formatIds&&(new Set(value.formatIds).size!==value.formatIds.length||value.formatIds.some(format=>!disciplines.some(d=>d.formats.some(f=>f.id===format)))))fail("formatIds");
 if(value.level){
  const range=value.level,system=domain.systems.find(s=>s.id===range.systemId);
  if(!system||system.source!==range.source||system.version!==range.systemVersion||range.min>range.max){fail("level");return;}
  if(domain.disciplines.length>1&&!discipline||system.disciplines&&!disciplines.every(d=>system.disciplines!.includes(d.id)))fail("disciplineId");
  if(requiresRatingFormat(system.id)&&value.formatIds?.length!==1)fail("formatIds");
  const supportedFormats=system.formats;
  if(supportedFormats&&(!value.formatIds||value.formatIds.some(format=>!supportedFormats.includes(format))))fail("formatIds");
  for(const number of [range.min,range.max])if(system.levels?!system.levels.some(l=>l.value===number):number<(system.min??0)||number>(system.max??0)||Math.abs((number-(system.min??0))/(system.step??1)-Math.round((number-(system.min??0))/(system.step??1)))>0.00001)fail("level");
 }
 if(value.includeUnclassified&&!value.level)fail("includeUnclassified");
 if(value.pickleball){
  const type=value.pickleball.ratingType;
  if(value.sportId!=="pickleball"||value.level?.systemId==="dupr.entered"
    ||type&&value.formatIds&&!value.formatIds.includes(type==="singles"?"singles":"doubles"))fail("pickleball");
 }
 for(const [key,number]of Object.entries(value.metrics??{})){
  const spec=domain.metrics.find(m=>m.id===key);
  if(!spec||number<spec.min||number>spec.max||(spec.integer||spec.pace)&&!Number.isInteger(number)||spec.disciplines&&(!discipline||!spec.disciplines.includes(discipline.id))){fail("metrics");continue;}
  const other=spec.pair?(value.metrics??{})[spec.pair]:undefined;
  if(key.endsWith("Min")&&other!==undefined&&number>other)fail("metrics");
  if(spec.requires?.some(required=>value.metrics?.[required]===undefined))fail("metrics");
 }
 for(const [key,choice]of Object.entries(value.context??{}))if(!domain.contexts.find(c=>c.id===key)?.options.some(o=>o.id===choice))fail("context");
});
export type SearchCriteria=z.infer<typeof searchCriteriaSchema>;
export function canonicalCriteria(value:SearchCriteria|undefined):SearchCriteria|undefined{
 if(!value)return undefined;
 const metrics=Object.fromEntries(Object.entries(value.metrics??{}).sort(([a],[b])=>a.localeCompare(b))),context=Object.fromEntries(Object.entries(value.context??{}).sort(([a],[b])=>a.localeCompare(b)));
 const pickleball=value.pickleball;
 if(!value.disciplineId&&!value.formatIds?.length&&!value.level&&!Object.keys(metrics).length&&!Object.keys(context).length&&!value.purpose&&!pickleball)return undefined;
 return {version:2,sportId:value.sportId,...(value.disciplineId?{disciplineId:value.disciplineId}:{}),...(value.formatIds?.length?{formatIds:[...value.formatIds].sort()}:{}),...(value.level?{level:{...value.level}}:{}),...(Object.keys(metrics).length?{metrics}:{}),...(Object.keys(context).length?{context}:{}),...(value.purpose?{purpose:value.purpose}:{}),...(value.level&&value.includeUnclassified?{includeUnclassified:true}:{}),
  ...(pickleball?{pickleball:{
   ...(pickleball.ratingType?{ratingType:pickleball.ratingType}:{}),
   ...(pickleball.playerRating!==undefined?{playerRating:pickleball.playerRating}:{}),
   ...(pickleball.program?{program:pickleball.program}:{}),
   ...(pickleball.acceptsNr?{acceptsNr:true as const}:{}),
  }}:{}),
 };
}
export type SearchMatch="matched"|"open"|"unclassified";
export type SearchCandidate={sportId:string;assessment?:SportAssessment|null;level?:string;rawChoices?:Record<string,string>;brief?:SessionBrief;positions?:PositionCapacity|null};
const briefKeys:Record<string,keyof SessionBrief>={distanceKm:"distance_km",paceMin:"pace_min",paceMax:"pace_max",speedMin:"speed_min",speedMax:"speed_max"};
export function searchMatchKind(game:SearchCandidate,criteria:SearchCriteria|undefined,waitlistOnly=false):SearchMatch|null{
 if(!criteria)return "matched";
 if(game.sportId!==criteria.sportId)return null;
 if(criteria.pickleball&&!matchesPickleballPlan(game.brief?.pickleball,criteria.pickleball))return null;
 const domain=sportDomain(criteria.sportId);if(!domain)return null;
 const running=game.brief?.running;
 const cycling=game.brief?.cycling;
 const swimming=game.brief?.swimming;
 if(running&&criteria.metrics&&!matchesRunningMetrics(running,criteria.metrics))return null;
 if(cycling&&criteria.metrics&&!matchesCyclingMetrics(cycling,criteria.metrics))return null;
 if(swimming&&criteria.metrics&&!matchesSwimmingMetrics(swimming,criteria.metrics))return null;
 const value=game.assessment,declared=value?.formatId??game.rawChoices?.format;
 if(value&&value.sportId!==game.sportId)return null;
 const discipline=value?.disciplineId??domain.disciplines.find(d=>d.formats.some(f=>f.id===declared))?.id;
 if(criteria.disciplineId&&discipline!==criteria.disciplineId)return null;
 if(criteria.formatIds&&!criteria.formatIds.includes(declared??""))return null;
 let kind:SearchMatch="matched";
 if(criteria.level){
  const range=criteria.level;
  if(value){
   if(value.version!==1)return null;
   // Enumerated compatible formats implement the shared-system OR explicitly.
   const allowed=domain.disciplines.filter(d=>!criteria.disciplineId||d.id===criteria.disciplineId).flatMap(d=>d.formats.map(f=>f.id));
   if(!allowed.includes(value.formatId))return null;
   if(value.requirement==="any")kind="open";
   else{
    if(value.systemId&&(value.systemId!==range.systemId||value.systemVersion!==range.systemVersion||value.source!==range.source))return null;
    if(value.requirement==="unknown"){if(!criteria.includeUnclassified)return null;kind="unclassified";}
    else if(value.requirement!=="range"||value.systemId!==range.systemId||value.min===undefined||value.max===undefined||value.max<range.min||value.min>range.max)return null;
   }
  }else if(game.level==="all")kind="open";
  else {if(!criteria.includeUnclassified)return null;kind="unclassified";}
 }
 const metric=(key:string):number|undefined=>{
  if(value?.metrics[key]!==undefined)return value.metrics[key];
  if(!["running","cycling"].includes(game.sportId)||!briefKeys[key])return undefined;
  const result=game.brief?.[briefKeys[key]];return typeof result==="number"?result:undefined;
 };
 for(const [key,wanted]of Object.entries(running||cycling||swimming?{}:criteria.metrics??{})){
  if(key.endsWith("Min")){const upper=metric(key.slice(0,-3)+"Max");if(upper===undefined||upper<wanted)return null;}
  else if(key.endsWith("Max")){const lower=metric(key.slice(0,-3)+"Min");if(lower===undefined||lower>wanted)return null;}
  else {const actual=metric(key);if(actual===undefined||(isMinimumMetric(key)?actual<wanted:actual>wanted))return null;}
 }
 for(const [key,wanted]of Object.entries(criteria.context??{})){
  if(cycling&&key==="bike"){if(!cycling.bikes.some(bike=>bike===wanted))return null;continue;}
  const position=key==="position"&&game.sportId==="football"?recruitmentPosition(wanted):undefined;
  if(position&&game.positions){if(game.positions[position][searchableCapacity(waitlistOnly)]<=0)return null;continue;}
  if((value?.context[key]??game.rawChoices?.[key])!==wanted)return null;
 }
 if(criteria.purpose&&value?.purpose!==criteria.purpose)return null;
 return kind;
}
export function criteriaSummary(value:SearchCriteria|undefined){
 if(!value)return "";const domain=sportDomain(value.sportId),parts:string[]=[];
 if(value.level){
  const {systemId,min,max}=value.level,system=domain?.systems.find(item=>item.id===systemId);
  const label=(n:number)=>(system?.levels?.find(item=>item.value===n)?.label??String(n)).replaceAll("-","−");
  const range=min===max?label(min):`${label(min)}–${label(max)}`;
  parts.push(system&&!system.levels?`${system.label.split(" · ",1)[0]} ${range}`:range);
 }
 if(value.formatIds)parts.push(value.formatIds.map(id=>domain?.disciplines.flatMap(d=>d.formats).find(f=>f.id===id)?.label??id).join(" / "));
 if(value.disciplineId&&domain?.disciplines.length!==1)parts.unshift(domain?.disciplines.find(d=>d.id===value.disciplineId)?.label??value.disciplineId);
 const m=value.metrics??{};
 for(const [lower,upper,unit,pace]of [["paceMin","paceMax","/km",true],["speedMin","speedMax"," km/h",false],["swimPaceMin","swimPaceMax","/100m",true]] as const)if(m[lower]!==undefined||m[upper]!==undefined){const label=(key:string)=>m[key]===undefined?"…":pace?formatPace(m[key]):String(m[key]);parts.push(label(lower)+"–"+label(upper)+unit);}
 if(m.distanceKm!==undefined)parts.push("≤ "+m.distanceKm+" km");if(m.distanceM!==undefined)parts.push("≤ "+m.distanceM+" m");
 for(const spec of domain?.metrics??[])if(m[spec.id]!==undefined&&!["paceMin","paceMax","speedMin","speedMax","swimPaceMin","swimPaceMax","distanceKm","distanceM"].includes(spec.id))parts.push((domainCopy[spec.label as keyof typeof domainCopy]??spec.label)+(isMinimumMetric(spec.id)?" ≥ ":" ≤ ")+m[spec.id]);
 for(const spec of domain?.contexts??[])if(value.context?.[spec.id])parts.push(spec.label+" · "+(spec.options.find(o=>o.id===value.context![spec.id])?.label??value.context[spec.id]));
 if(value.purpose)parts.push({social:"Giao lưu",practice:"Tập luyện",competition:"Thi đấu"}[value.purpose]);
 if(value.pickleball){
  const filter=value.pickleball;
  if(filter.program)parts.push(pickleballV5Vi.programs[filter.program]);
  if(filter.ratingType)parts.push("DUPR "+pickleballV5Vi.ratingTypes[filter.ratingType]+(filter.playerRating===undefined?"":" "+formatDupr(filter.playerRating)));
  if(filter.acceptsNr)parts.push(pickleballV5Vi.nrYes);
 }
 return parts.join(" · ");
}
