"use client";
import {useEffect,useState} from "react";
import {timeDomainVi as copy} from "@/i18n/time-domain-vi";
import {discoveryV2Vi} from "@/i18n/discovery-v2-vi";
import {timeZoneLabel} from "@/i18n/time-zone";
import {localDate,addDate,upcomingTime,timeFilterSchema,type GameTimeFilter,type WeeklyAvailability} from "./time-domain";
export const minuteText=(n:number)=>`${Math.floor(n/60).toString().padStart(2,"0")}:${(n%60).toString().padStart(2,"0")}`;
function ClockInput({value,onChange,required=false,end=false}:{value:number|undefined;onChange:(value:number|undefined)=>void;required?:boolean;end?:boolean}){
 const [text,setText]=useState(value===undefined?"":minuteText(value));
 useEffect(()=>{if(value===undefined)setText("");else if(Number.isFinite(value))setText(minuteText(value));},[value]);
 const pattern=end?"(?:[01][0-9]|2[0-3]):[0-5][0-9]|24:00":"(?:[01][0-9]|2[0-3]):[0-5][0-9]";
 return <input data-filter-validate type="text" inputMode="text" autoComplete="off" required={required} maxLength={5} pattern={pattern} placeholder="HH:mm" title={copy.clockHelp} value={text}
  onChange={event=>{const next=event.target.value;setText(next);const [h,m]=next.split(":").map(Number);onChange(next===""?undefined:new RegExp("^(?:"+pattern+")$").test(next)?h*60+m:NaN);}}/>;
}
export function TimeFields({value,onChange,now,timeZone,advanced=true,compact=false}:{value:GameTimeFilter;onChange:(value:GameTimeFilter)=>void;now:string;timeZone:string;advanced?:boolean;compact?:boolean}){
 const today=localDate(new Date(now),timeZone),last=addDate(today,30);
 return <section className="grid gap-3"><label className="field-label">{copy.label}<select value={value.preset} onChange={e=>{const preset=e.target.value as GameTimeFilter["preset"];onChange({...value,preset,startDate:["date","range"].includes(preset)?today:undefined,endDate:preset==="range"?today:undefined});}}>{Object.entries(copy.presets).filter(([key])=>advanced||key!=="range").map(([id,label])=><option key={id} value={id}>{label}</option>)}</select></label>
  {["date","range"].includes(value.preset)&&<div className="grid gap-3 sm:grid-cols-2"><label className="field-label">{copy.startDate}<input data-filter-validate type="date" required min={today} max={last} value={value.startDate??""} onChange={e=>onChange({...value,startDate:e.target.value})}/></label>{value.preset==="range"&&<label className="field-label">{copy.endDate}<input data-filter-validate type="date" required min={value.startDate??today} max={last} value={value.endDate??""} onChange={e=>onChange({...value,endDate:e.target.value})}/></label>}</div>}
  {advanced&&<><div className="grid gap-3 sm:grid-cols-2"><label className="field-label">{copy.start}<ClockInput value={value.startMinute} onChange={startMinute=>onChange({...value,startMinute})}/></label><label className="field-label">{copy.end}<ClockInput end value={value.endMinute} onChange={endMinute=>onChange({...value,endMinute})}/></label></div><label className="flex min-h-11 items-center gap-2 text-sm"><input type="checkbox" checked={value.overnight} onChange={e=>onChange({...value,overnight:e.target.checked})}/>{copy.overnight}</label></>}
  {!timeFilterSchema.safeParse(value).success&&<p role="status" className="text-sm text-amber-800">{copy.invalid}</p>}
  {advanced&&(compact?<details className="text-sm text-slate-600"><summary className="cursor-pointer py-2">{discoveryV2Vi.clockZone}</summary><p>{copy.help}</p></details>:<p className="text-xs text-slate-600">{copy.help} ({timeZoneLabel(timeZone)})</p>)}
 </section>;
}
export function AvailabilityEditor({initial,legacy}:{initial:WeeklyAvailability|null;legacy:string}){
 const [schedule,setSchedule]=useState<WeeklyAvailability|null>(initial);
 return <section className="grid gap-3"><h3 className="text-lg font-bold">{copy.availability}</h3><input type="hidden" name="availability" value={JSON.stringify(schedule)}/>
  <p className="text-xs text-slate-600">{copy.legacy}: {legacy}. {copy.legacyHelp}</p>
  <label className="flex min-h-11 items-center gap-2 text-sm"><input type="checkbox" checked={!!schedule} onChange={e=>setSchedule(e.target.checked?{version:1,timeZone:"Asia/Ho_Chi_Minh",flexible:true,intervals:[]}:null)}/>{copy.edit}</label>
  {schedule&&<>
   <label className="field-label">{copy.timezone}<select value={schedule.timeZone} onChange={e=>setSchedule({...schedule,timeZone:e.target.value})}>{[...new Set([schedule.timeZone,"Asia/Ho_Chi_Minh","Asia/Bangkok","Asia/Singapore","Asia/Tokyo","UTC","America/New_York","Europe/London"])].map(zone=><option key={zone} value={zone}>{timeZoneLabel(zone)}</option>)}</select></label>
   <label className="flex min-h-11 items-center gap-2 text-sm"><input type="checkbox" checked={schedule.flexible} onChange={e=>setSchedule({...schedule,flexible:e.target.checked,intervals:e.target.checked?[]:[{day:1,start:1080,end:1200,overnight:false}]})}/>{copy.flexible}</label>
   {!schedule.flexible&&<>
    {schedule.intervals.map((interval,index)=><fieldset key={index} className="grid gap-3 border-t border-slate-200 pt-3 sm:grid-cols-3"><legend className="sr-only">{copy.availability} {index+1}</legend>
     <label className="field-label">{copy.availability}<select value={interval.day} onChange={e=>setSchedule({...schedule,intervals:schedule.intervals.map((i,n)=>n===index?{...i,day:Number(e.target.value)}:i)})}>{copy.days.map((day,n)=><option key={day} value={n+1}>{day}</option>)}</select></label>
     {(["start","end"]as const).map(key=><label key={key} className="field-label">{key==="start"?copy.after:copy.before}<ClockInput required end={key==="end"} value={interval[key]} onChange={minute=>setSchedule({...schedule,intervals:schedule.intervals.map((i,n)=>n===index?{...i,[key]:minute??NaN}:i)})}/></label>)}
     <label className="flex min-h-11 items-center gap-2 text-sm sm:col-span-2"><input type="checkbox" checked={interval.overnight} onChange={e=>setSchedule({...schedule,intervals:schedule.intervals.map((i,n)=>n===index?{...i,overnight:e.target.checked}:i)})}/>{copy.overnight}</label><button type="button" className="sm-action-link justify-self-start" onClick={()=>setSchedule({...schedule,intervals:schedule.intervals.filter((_,n)=>n!==index)})}>{copy.remove}</button>
    </fieldset>)}
    {schedule.intervals.length<28&&<button type="button" className="filter-button justify-self-start" onClick={()=>setSchedule({...schedule,intervals:[...schedule.intervals,{day:1,start:1080,end:1200,overnight:false}]})}>{copy.add}</button>}
   </>}
  </>}
 </section>;
}
