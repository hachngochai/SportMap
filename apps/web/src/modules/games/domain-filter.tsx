"use client";
import {domainCopy as copy,emptyAssessment,type SportDomainFilter} from "./sport-domain";
import {AssessmentFields} from "./sport-domain-editor";
export function DomainFilter({sportId,value,onChange,hidePosition=false}:{sportId:string;value:SportDomainFilter|undefined;onChange:(value:SportDomainFilter|undefined)=>void;hidePosition?:boolean}){
 return <section className="grid gap-3"><label className="flex min-h-11 items-center gap-2 font-semibold"><input type="checkbox" checked={!!value} onChange={e=>onChange(e.target.checked?{assessment:emptyAssessment(sportId),includeUnclassified:false}:undefined)}/>{copy.heading}</label>
  {value&&<><AssessmentFields value={value.assessment} hidePosition={hidePosition} kind="filter" onChange={assessment=>onChange({...value,assessment})}/><label className="flex min-h-11 items-start gap-2 text-sm"><input type="checkbox" checked={value.includeUnclassified} onChange={e=>onChange({...value,includeUnclassified:e.target.checked})}/>{copy.includeUnclassified}</label><p className="text-xs text-slate-600">{copy.unclassifiedHelp}</p></>}
 </section>;
}
