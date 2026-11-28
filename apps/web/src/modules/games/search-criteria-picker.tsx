"use client";
import {useState} from "react";
import {discoveryV2Vi as copy} from "@/i18n/discovery-v2-vi";
import {FilterDialog} from "@/modules/ui/filter-dialog";
import {sportDomain,type DomainContext} from "./sport-domain";
import {MetricInput} from "./sport-domain-editor";
import {canonicalCriteria,enduranceSearchLabel,requiresRatingFormat,searchCriteriaSchema,type SearchCriteria} from "./search-criteria";
import {PickleballSearchFields} from "./pickleball/search-fields";

const primaryContextForSport: Readonly<Partial<Record<string, string>>> = { football: "position" };

export function SearchCriteriaPicker({sportId,value,onApply,onCancel,returnFocus,sessionPlans=false}:{sportId:string;value:SearchCriteria|undefined;onApply:(value:SearchCriteria|undefined)=>void;onCancel:()=>void;returnFocus?:HTMLElement|null;sessionPlans?:boolean}){
 const domain=sportDomain(sportId)!;
 const [draft,setDraft]=useState<SearchCriteria>(()=>structuredClone(value??{version:2,sportId}));
 const [selectedSystem,setSystem]=useState(value?.level?.systemId??"");
 const [min,setMin]=useState(value?.level?.min===undefined?"":String(value.level.min)),[max,setMax]=useState(value?.level?.max===undefined?"":String(value.level.max));
 const [anchor,setAnchor]=useState<number|null>(null);
 const [pickleballRating,setPickleballRating]=useState(value?.pickleball?.playerRating===undefined?"":String(value.pickleball.playerRating/1000));
 const discipline=draft.disciplineId?domain.disciplines.find(d=>d.id===draft.disciplineId):domain.disciplines.length===1?domain.disciplines[0]:undefined;
 const systems=discipline?domain.systems.filter(s=>!s.disciplines||s.disciplines.includes(discipline.id)):[];
 const system=systems.length===1?systems[0]:systems.find(s=>s.id===selectedSystem);
 const needsFormat=system&&requiresRatingFormat(system.id)&&draft.formatIds?.length!==1;
 const allowedFormats=system?.formats;
 const incompatibleFormat=allowedFormats&&(!draft.formatIds||draft.formatIds.some(format=>!allowedFormats.includes(format)));
 const ratingEnabled=!!system&&!needsFormat&&!incompatibleFormat;
 const incomplete=(min==="")!==(max==="")||min!==""&&!ratingEnabled;
 const criteria:SearchCriteria={...draft,level:min!==""&&max!==""&&system?{systemId:system.id,systemVersion:1,source:system.source,min:Number(min),max:Number(max)}:undefined,includeUnclassified:min!==""&&max!==""?draft.includeUnclassified:undefined};
 const valid=!incomplete&&searchCriteriaSchema.safeParse(criteria).success;
 const changeDiscipline=(id:string)=>{setDraft({...draft,disciplineId:id||undefined,formatIds:undefined,metrics:undefined,level:undefined,includeUnclassified:undefined});setMin("");setMax("");setSystem("");setAnchor(null);};
 const metricsLabel=enduranceSearchLabel(domain.id);
 const primaryContext=sessionPlans?primaryContextForSport[sportId]:undefined;
 const prominent=domain.contexts.find(context=>context.id===primaryContext);
 const additionalContexts=domain.contexts.filter(context=>context!==prominent);
 const contextField=(context:DomainContext)=><label className="field-label" key={context.id}>{context.label}
  <select value={draft.context?.[context.id]??""} onChange={event=>{
   const values={...draft.context};
   if(event.target.value)values[context.id]=event.target.value;
   else delete values[context.id];
   setDraft({...draft,context:values});
  }}><option value="">{copy.all}</option>{context.options.map(option=><option key={option.id} value={option.id}>{option.label}</option>)}</select>
 </label>;
 return <FilterDialog title={metricsLabel??copy.skillTitle} className="criteria-picker" applyLabel={metricsLabel?copy.applyMetrics:copy.applySkill} canApply={valid} returnFocus={returnFocus} onCancel={onCancel} onApply={()=>onApply(canonicalCriteria(criteria))}>
  {domain.disciplines.length>1&&<label className="field-label">{copy.discipline}<select value={draft.disciplineId??""} onChange={e=>changeDiscipline(e.target.value)}><option value="">{copy.all}</option>{domain.disciplines.map(d=><option key={d.id} value={d.id}>{d.label}</option>)}</select></label>}
  <label className="field-label">{copy.format}<select value={draft.formatIds?.[0]??""} onChange={e=>{
   const format=e.target.value;
   setDraft({...draft,formatIds:format?[format]:undefined});
   if(system&&(requiresRatingFormat(system.id)||allowedFormats&&!allowedFormats.includes(format))){
    setMin("");setMax("");setAnchor(null);
    if(allowedFormats)setSystem("");
   }
  }}><option value="">{copy.all}</option>{(discipline?[discipline]:domain.disciplines).map(d=><optgroup key={d.id} label={d.label}>{d.formats.map(f=><option key={f.id} value={f.id}>{f.label}</option>)}</optgroup>)}</select></label>
  {prominent&&contextField(prominent)}
  {systems.length>1&&<label className="field-label">{copy.system}<select value={selectedSystem} onChange={e=>{
   const choice=systems.find(item=>item.id===e.target.value);
   setSystem(e.target.value);setMin("");setMax("");setAnchor(null);
   if(choice?.formats?.length===1)setDraft({...draft,formatIds:choice.formats});
   if(e.target.value==="dupr.entered"){setDraft({...draft,pickleball:undefined});setPickleballRating("");}
  }}><option value="">{copy.chooseSystem}</option>{systems.map(s=><option key={s.id} value={s.id}>{s.label}</option>)}</select></label>}
  {domain.systems.length>0&&!discipline&&<p className="text-sm text-slate-600">{copy.chooseDiscipline}</p>}
  {needsFormat&&<p className="text-sm text-slate-600">{copy.duprFormat}</p>}
  {system?.levels?<fieldset disabled={!ratingEnabled} className="grid gap-3"><legend className="mb-2 font-semibold">{copy.skill}</legend><div className="rating-options" role="group" aria-label={copy.skill}>{system.levels.map(level=><button type="button" key={level.value} aria-pressed={min!==""&&max!==""&&level.value>=Number(min)&&level.value<=Number(max)} title={level.help} onClick={()=>{if(anchor===null){setMin(String(level.value));setMax(String(level.value));setAnchor(level.value);}else{setMin(String(Math.min(anchor,level.value)));setMax(String(Math.max(anchor,level.value)));setAnchor(null);}}}>{level.label.replaceAll("-","−")}</button>)}</div><p className="text-sm text-slate-600">{copy.rangeHelp}</p><p role="status" className="text-sm">{min&&max?`${system.levels.find(l=>String(l.value)===min)?.label} – ${system.levels.find(l=>String(l.value)===max)?.label}`:copy.rangeEmpty}</p>{min&&<button type="button" className="sm-action-link justify-self-start" onClick={()=>{setMin("");setMax("");setAnchor(null);}}>{copy.clearSkill}</button>}</fieldset>:system?<fieldset disabled={!ratingEnabled} className="grid gap-3 sm:grid-cols-2"><legend className="mb-2 font-semibold">{copy.skill}</legend><label className="field-label">{copy.from}<input data-filter-validate type="number" min={system.min} max={system.max} step={system.step} value={min} onChange={e=>setMin(e.target.value)}/></label><label className="field-label">{copy.to}<input data-filter-validate type="number" min={system.min} max={system.max} step={system.step} value={max} onChange={e=>setMax(e.target.value)}/></label></fieldset>:null}
  {system?.source==="external-unverified"&&<p className="text-sm text-slate-600">{copy.ratingUnverified}</p>}
  {domain.systems.length>0&&<details className="text-sm text-slate-600"><summary className="cursor-pointer py-2">{copy.skillHelp}</summary><p>{domain.help}</p>{system?.levels&&<ul className="mt-2 grid gap-2">{system.levels.map(level=><li key={level.value}><strong>{level.label}</strong>: {level.help}</li>)}</ul>}</details>}
  {domain.metrics.length>0&&<div className="grid gap-3 sm:grid-cols-2">{domain.metrics.filter(m=>!m.disciplines||discipline&&m.disciplines.includes(discipline.id)).map(metric=><MetricInput key={metric.id} metric={metric} label={copy[metric.id as keyof typeof copy]??metric.label} value={draft.metrics?.[metric.id]} onChange={number=>{const metrics={...draft.metrics};if(number===undefined)delete metrics[metric.id];else metrics[metric.id]=number;setDraft({...draft,metrics});}}/>)}</div>}
  {metricsLabel&&<p className="text-sm text-slate-600">{copy.quantHelp}</p>}
  {criteria.level&&<div><label className="flex min-h-11 items-center gap-3 text-sm"><input type="checkbox" checked={!!draft.includeUnclassified} onChange={e=>setDraft({...draft,includeUnclassified:e.target.checked})}/>{copy.unknown}</label><p className="text-sm text-slate-600">{copy.unknownHelp}</p></div>}
  <label className="field-label">{copy.purpose}<select value={draft.purpose??""} onChange={e=>setDraft({...draft,purpose:e.target.value as SearchCriteria["purpose"]||undefined})}><option value="">{copy.all}</option>{(["social","practice","competition"]as const).map(p=><option key={p} value={p}>{copy[p]}</option>)}</select></label>
  {sessionPlans&&sportId==="pickleball"&&<PickleballSearchFields value={draft.pickleball} rating={pickleballRating} onChange={(pickleball,rating)=>{
   setDraft({...draft,pickleball});setPickleballRating(rating);
   if(pickleball&&selectedSystem==="dupr.entered"){setSystem("");setMin("");setMax("");setAnchor(null);}
  }}/>}
  {additionalContexts.length>0&&<details><summary className="cursor-pointer py-3 text-sm">{copy.context}</summary><div className="grid gap-3">{additionalContexts.map(contextField)}</div></details>}
  {!valid&&<p role="status" className="text-sm text-red-800">{copy.invalid}</p>}
 </FilterDialog>;
}
