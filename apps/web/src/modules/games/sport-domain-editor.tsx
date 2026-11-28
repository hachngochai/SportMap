"use client";
import {useState} from "react";
import {sportDomain,domainCopy as copy,emptyAssessment,formatPace,parsePace,assessmentSchema,type SportAssessment,type DomainMetric} from "./sport-domain";

export function MetricInput({metric,value,onChange,label}:{metric:DomainMetric;value:number|undefined;onChange:(value:number|undefined)=>void;label?:string}){
 const [text,setText]=useState(value===undefined?"":metric.pace?formatPace(value):String(value));
 return <label className="field-label">{label??copy[metric.label as keyof typeof copy]??metric.label}
  <input data-filter-validate type={metric.pace?"text":"number"} inputMode={metric.pace?"text":"decimal"} pattern={metric.pace?"[0-9]{1,2}:[0-5][0-9]":undefined} min={metric.pace?undefined:metric.min} max={metric.pace?undefined:metric.max} step={metric.integer?1:"any"} value={text} placeholder={metric.pace?"5:30":undefined}
   onChange={e=>{setText(e.target.value);onChange(e.target.value===""?undefined:metric.pace?parsePace(e.target.value):Number(e.target.value));}}/>
 </label>;
}
export function AssessmentFields({value,onChange,kind="game",showPurpose=true,hidePosition=false,lockFormat=false}:{value:SportAssessment;onChange:(value:SportAssessment)=>void;kind?:"game"|"profile"|"filter";showPurpose?:boolean;hidePosition?:boolean;lockFormat?:boolean}){
 const domain=sportDomain(value.sportId);if(!domain)return null;
 const discipline=domain.disciplines.find(d=>d.id===value.disciplineId)??domain.disciplines[0];
 const systems=domain.systems.filter(s=>(!s.disciplines||s.disciplines.includes(discipline.id))&&(!s.formats||s.formats.includes(value.formatId)));
 const applicableMetrics=domain.metrics.filter(metric=>!metric.disciplines||metric.disciplines.includes(discipline.id));
 const system=systems.find(s=>s.id===value.systemId);
 const updateSystem=(id:string)=>{
  const selected=systems.find(s=>s.id===id);
  onChange({...value,systemId:selected?.id,systemVersion:selected?1:undefined,source:selected?.source,min:undefined,max:undefined,requirement:"unknown"});
 };
 const requirement=(next:SportAssessment["requirement"])=>{
  const selected=system??systems[0],first=selected?.levels?.[0].value??selected?.min;
  onChange({...value,requirement:next,min:next==="range"?first:undefined,max:next==="range"?first:undefined,
   systemId:next==="range"?selected?.id:system?.id,systemVersion:next==="range"?selected?.version as 1:system?1:undefined,source:next==="range"?selected?.source:system?.source});
 };
 return <div className="grid min-w-0 gap-3">
  {!lockFormat&&<div className="grid gap-3 sm:grid-cols-2">
   <label className="field-label">{copy.discipline}<select value={discipline.id} onChange={e=>{const next=domain.disciplines.find(d=>d.id===e.target.value)!;onChange({...emptyAssessment(value.sportId,kind==="profile"?"profile":"game"),disciplineId:next.id,formatId:next.formats[0].id});}}>{domain.disciplines.map(d=><option key={d.id} value={d.id}>{d.label}</option>)}</select></label>
   <label className="field-label">{copy.format}<select value={value.formatId} onChange={e=>{
    const formatId=e.target.value;
    const next={...value,formatId};
    if(system?.formats&&!system.formats.includes(formatId)){
     next.systemId=undefined;next.systemVersion=undefined;next.source=undefined;next.min=undefined;next.max=undefined;
     if(next.requirement==="range")next.requirement="unknown";
    }
    onChange(next);
   }}>{discipline.formats.map(f=><option key={f.id} value={f.id}>{f.label}</option>)}</select></label>
  </div>}
  {systems.length>0&&<>
   <label className="field-label">{copy.system}<select value={value.systemId??""} onChange={e=>updateSystem(e.target.value)}><option value="">{copy.unknown}</option>{systems.map(s=><option key={s.id} value={s.id}>{s.label}</option>)}</select></label>
   <label className="field-label">{copy.requirement}<select value={value.requirement} onChange={e=>requirement(e.target.value as SportAssessment["requirement"])}>
    {kind!=="filter"&&<option value="unknown">{system?.source==="external-unverified"?copy.nr:copy.unknown}</option>}
    {kind!=="profile"&&<option value="any">{copy.any}</option>}{kind==="game"&&<option value="newcomers">{copy.newcomers}</option>}<option value="range">{copy.range}</option>
   </select></label>
   {value.requirement==="range"&&system&&<div className="grid gap-3 sm:grid-cols-2">{(["min","max"]as const).map(key=><label key={key} className="field-label">{key==="min"?copy.from:copy.to}
    {system.levels?<select value={value[key]} onChange={e=>onChange({...value,[key]:Number(e.target.value)})}>{system.levels.map(l=><option key={l.value} value={l.value}>{l.label}</option>)}</select>:<input data-filter-validate type="number" required min={system.min} max={system.max} step={system.step} value={value[key]??""} onChange={e=>onChange({...value,[key]:e.target.value===""?undefined:Number(e.target.value)})}/>}
   </label>)}</div>}
   {system?.levels&&value.requirement==="range"&&<p className="text-sm text-slate-600">{system.levels.filter(l=>l.value>=value.min!&&l.value<=value.max!).map(l=>`${l.label}: ${l.help}`).join(" ")}</p>}
   {system&&<p className="text-xs font-semibold text-slate-600">{copy[system.source]}
    {system.sourceUrl&&<> · <a className="underline" href={system.sourceUrl} target="_blank" rel="noreferrer">{copy.ratingReference}</a></>}
   </p>}
  </>}
  {applicableMetrics.length>0&&<fieldset className="grid gap-3 sm:grid-cols-2"><legend className="mb-2 font-semibold">{kind==="filter"?copy.filterMetricsLabel:copy.metrics}</legend>
   {applicableMetrics.map(metric=><MetricInput key={value.disciplineId+metric.id} metric={metric} value={value.metrics[metric.id]} onChange={n=>{
    const metrics={...value.metrics},context={...value.context};
    if(n===undefined){
     delete metrics[metric.id];
     for(const field of domain.contexts)if(field.requiresMetric===metric.id)delete context[field.id];
    }else metrics[metric.id]=n;
    onChange({...value,metrics,context});
   }}/>)}
  </fieldset>}
  {kind==="filter"&&applicableMetrics.length>0&&<p className="text-xs text-slate-600">{copy.filterMetricsHelp}</p>}
  {applicableMetrics.some(m=>m.pace)&&<p className="text-xs text-slate-600">{copy.paceHelp}</p>}
  {domain.contexts.filter(c=>!(hidePosition&&c.id==="position")&&(!c.requiresMetric||value.metrics[c.requiresMetric]!==undefined)).map(context=><label key={context.id} className="field-label">{context.label}<select data-context={context.id} value={value.context[context.id]??""} onChange={e=>{const next={...value.context};if(e.target.value)next[context.id]=e.target.value;else delete next[context.id];onChange({...value,context:next});}}><option value="">{copy.unknown}</option>{context.options.map(o=><option key={o.id} value={o.id}>{o.label}</option>)}</select></label>)}
  {showPurpose&&<label className="field-label">{copy.purpose}<select value={value.purpose??""} onChange={e=>onChange({...value,purpose:e.target.value as SportAssessment["purpose"]||undefined})}><option value="">{copy.unknown}</option>{(["social","practice","competition"]as const).map(p=><option key={p} value={p}>{copy[p]}</option>)}</select></label>}
  {!assessmentSchema.safeParse(value).success&&<p role="status" className="text-sm text-amber-800">{copy.invalid}</p>}
  <details className="text-xs text-slate-600"><summary className="cursor-pointer py-2">{copy.versionHelp}</summary><p className="mt-2">{domain.help}</p></details>
 </div>;
}
export function SportDomainEditor({sportId,name,initial,kind="game",optional=false,onAssessmentChange,lockFormat}:{sportId:string;name:string;initial?:SportAssessment|null;kind?:"game"|"profile";optional?:boolean;onAssessmentChange?:(value:SportAssessment)=>void;lockFormat?:boolean}){
 const [value,setValue]=useState<SportAssessment>(()=>initial??emptyAssessment(sportId,kind));
 const [enabled,setEnabled]=useState(!optional||!!initial);
 return <section className="grid gap-3"><h3 className="font-bold">{copy.heading}</h3>{optional&&!initial&&<label className="flex min-h-11 items-center gap-2 text-sm"><input type="checkbox" checked={enabled} onChange={e=>setEnabled(e.target.checked)}/>{copy.add}</label>}<input type="hidden" name={name} value={JSON.stringify(enabled?value:null)}/>{enabled?<AssessmentFields value={value} onChange={next=>{setValue(next);onAssessmentChange?.(next);}} kind={kind} hidePosition={kind==="game"} lockFormat={lockFormat}/>:<p className="text-xs text-slate-600">{copy.legacyKeep}</p>}</section>;
}
export function ProfileDomainCollection({sportId,initial=[]}:{sportId:string;initial?:SportAssessment[]}){
 const [items,setItems]=useState(initial.map(value=>({key:JSON.stringify(value),value})));
 return <div className="grid gap-4"><input type="hidden" name={"domains-"+sportId} value={JSON.stringify(items.map(i=>i.value))}/>
  {items.map((item,index)=><section key={item.key} className="grid gap-3 border-t border-slate-200 pt-3"><AssessmentFields value={item.value} kind="profile" onChange={value=>setItems(items.map((old,i)=>i===index?{...old,value}:old))}/><button type="button" className="sm-action-link justify-self-start" onClick={()=>setItems(items.filter((_,i)=>i!==index))}>{copy.remove}</button></section>)}
  {items.length<8&&<button type="button" className="filter-button justify-self-start" onClick={()=>setItems([...items,{key:crypto.randomUUID(),value:emptyAssessment(sportId,"profile")}])}>{copy.add}</button>}
 </div>;
}
