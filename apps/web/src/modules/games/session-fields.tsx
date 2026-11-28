"use client";
import {useEffect,useRef,useState} from "react";
import {formatCost, sessionVi as copy} from "@/i18n/session-vi";
import {groupCalendarVi} from "@/i18n/group-calendar-vi";
import type {SessionBrief} from "./session-brief";
const field="min-h-11 rounded-lg border border-slate-300 bg-white px-3 py-2 font-normal";
export function SessionFields({sportId,errors,aa=false,canConfirmBooking=true,scheduledDuration,allowDuration=true,fixedPricing,initial}:{
 sportId:string;errors?:Record<string,string[]>;aa?:boolean;canConfirmBooking?:boolean;
 scheduledDuration?:{label:string;help:string;minutes?:number;required?:boolean};
 allowDuration?:boolean;
 fixedPricing?:{fee:number|null;duration:number};
 initial?:SessionBrief;
}){
 const [cost,setCost]=useState<string>(initial?.cost??"unknown"),[values,setValues]=useState<Record<string,string>>(()=>{
  const duration=initial?.duration??scheduledDuration?.minutes;
  return {duration:duration?.toString()??"",amount:initial?.amount?.toString()??"",unit:initial?.unit??"person"};
 }),[checks,setChecks]=useState<Record<string,boolean>>({});
 const optional = useRef<HTMLDetailsElement>(null);
 useEffect(() => {
   if (optional.current && errors && ["duration","booking","distance_km","pace_min","pace_max","speed_min","speed_max","dupr_min","dupr_max"]
     .some(key => errors[key]?.length)) optional.current.open = true;
 }, [errors]);
 const errorState = (name: string) => ({
   "aria-invalid": !!errors?.[name]?.length,
   "aria-describedby": errors?.[name]?.length ? "brief-" + name + "-error" : undefined,
 });
 const errorText = (name: string) => errors?.[name]?.length
   ? <span id={"brief-" + name + "-error"} role="alert" className="text-red-800">{copy.invalid}</span>
   : null;
 const numeric=(name:string,label:string,min:number,max:number,step=1)=><label className="grid gap-1 text-sm font-semibold">{label}<input name={"brief-"+name} type="number" required={name==="amount"||name==="duration"&&(scheduledDuration?.required??!!scheduledDuration)} value={values[name]??""} onChange={e=>setValues({...values,[name]:e.target.value})} min={min} max={max} step={step} className={field} {...errorState(name)}/>{errorText(name)}</label>;
 const pace=(name:string,label:string)=><label className="grid gap-1 text-sm font-semibold">{label}<input name={"brief-"+name} value={values[name]??""} onChange={e=>setValues({...values,[name]:e.target.value})} placeholder="7:00" pattern="[0-9]{1,2}:[0-5][0-9]" className={field} {...errorState(name)}/>{errorText(name)}</label>;
 const showBooking=canConfirmBooking&&!["running","cycling","swimming"].includes(sportId);
 const showOptions=allowDuration&&!scheduledDuration&&!fixedPricing||showBooking||!aa&&["running","cycling","pickleball"].includes(sportId);
 const groupCost = fixedPricing?.fee === null ? "unknown" : fixedPricing?.fee === 0 ? "free" : "estimate";
 return <div className="grid gap-4">
  {fixedPricing ? <div className="rounded-lg border border-slate-200 p-3 text-sm">
    <input type="hidden" name="brief-duration" value={fixedPricing.duration}/>
    <input type="hidden" name="brief-cost" value={groupCost}/>
    {groupCost==="estimate"&&<><input type="hidden" name="brief-amount" value={fixedPricing.fee??""}/><input type="hidden" name="brief-unit" value="person"/></>}
    <p className="font-semibold">{formatCost({cost:groupCost,amount:fixedPricing.fee??undefined,unit:"person"})} · {fixedPricing.duration} {groupCalendarVi.minutes}</p>
    <p className="mt-1 text-slate-600">{groupCalendarVi.clubPricing}</p>
  </div> : <>
  {scheduledDuration&&<div>{numeric("duration",scheduledDuration.label,15,720)}<p className="mt-1 text-xs text-slate-600">{scheduledDuration.help}</p></div>}
  <label className="grid gap-1 text-sm font-semibold">{copy.cost}<select name="brief-cost" className={field} value={cost} onChange={e=>setCost(e.target.value)}>{Object.entries(copy.costs).map(([id,label])=><option key={id} value={id}>{label}</option>)}</select></label>
  {cost==="estimate"&&<div className="grid gap-3 sm:grid-cols-2">{numeric("amount",copy.amount,1,5000000)}<label className="grid gap-1 text-sm font-semibold">{copy.unit}<select name="brief-unit" {...errorState("unit")} className={field} value={values.unit??"person"} onChange={e=>setValues({...values,unit:e.target.value})} required><option value="person">{copy.perPerson}</option><option value="session">{copy.perSession}</option></select>{errorText("unit")}</label></div>}
  <p className="text-xs text-slate-600">{copy.costHelp}</p>
  </>}
  {showOptions&&<details ref={optional} className="rounded-xl border border-slate-200 p-3"><summary className="cursor-pointer text-sm font-semibold">{copy.optional}</summary><div className="mt-3 grid gap-3">
   {allowDuration&&!scheduledDuration&&!fixedPricing&&numeric("duration",copy.duration,15,720)}
   {showBooking&&<label className="grid gap-1 text-sm font-semibold">{copy.booking}<select name="brief-booking" className={field} value={values.booking??"unknown"} onChange={e=>setValues({...values,booking:e.target.value})}><option value="unknown">{copy.bookingUnknown}</option><option value="host-confirmed">{copy.hostClaim}</option></select><span className="text-xs font-normal text-slate-600">{copy.bookingHelp}</span></label>}
   {!aa&&["running","cycling"].includes(sportId)&&numeric("distance_km",copy.distance,sportId==="running"?.5:1,sportId==="running"?200:1000,.5)}
   {!aa&&sportId==="running"&&<><div className="grid gap-3 sm:grid-cols-2">{pace("pace_min",copy.paceMin)}{pace("pace_max",copy.paceMax)}</div><label className="flex min-h-11 items-center gap-2 text-sm"><input type="checkbox" name="brief-multiple_paces" checked={checks.multiple_paces??false} onChange={e=>setChecks({...checks,multiple_paces:e.target.checked})}/>{copy.multiplePaces}</label></>}
   {!aa&&sportId==="cycling"&&<><div className="grid gap-3 sm:grid-cols-2">{numeric("speed_min",copy.speedMin,5,80,.5)}{numeric("speed_max",copy.speedMax,5,80,.5)}</div><label className="flex min-h-11 items-center gap-2 text-sm"><input type="checkbox" name="brief-regroup" checked={checks.regroup??false} onChange={e=>setChecks({...checks,regroup:e.target.checked})}/>{copy.regroup}</label></>}
   {!aa&&sportId==="pickleball"&&<><p className="text-xs text-slate-600">{copy.ratingHelp}</p><div className="grid gap-3 sm:grid-cols-2">{numeric("dupr_min",copy.duprMin,0,10,.1)}{numeric("dupr_max",copy.duprMax,0,10,.1)}</div></>}
   {sportId==="swimming"&&<p className="text-sm text-slate-600">{copy.swimSafety}</p>}
  </div></details>}
 </div>;
}
