import {z} from "zod";
const dayMs=86400000;
export const timeFilterSchema=z.strictObject({
 version:z.literal(1),preset:z.enum(["upcoming","today","tomorrow","weekend","date","range"]),
 startDate:z.iso.date().optional(),endDate:z.iso.date().optional(),
 startMinute:z.number().int().min(0).max(1439).optional(),endMinute:z.number().int().min(0).max(1440).optional(),overnight:z.boolean().default(false),
}).superRefine((v,ctx)=>{
 const fail=()=>ctx.addIssue({code:"custom",message:"invalid_time"});
 if(["date","range"].includes(v.preset)){
  if(!v.startDate||v.preset==="range"&&!v.endDate)fail();
  if(v.endDate&&(v.preset!=="range"||Date.parse(v.endDate)<Date.parse(v.startDate!)||(Date.parse(v.endDate)-Date.parse(v.startDate!))/dayMs>29))fail();
 }else if(v.startDate||v.endDate)fail();
 if((v.startMinute===undefined)!==(v.endMinute===undefined))fail();
 if(v.startMinute!==undefined&&v.endMinute!==undefined){if(v.startMinute===v.endMinute||v.overnight!==(v.endMinute<v.startMinute))fail();}
 else if(v.overnight)fail();
});
export type GameTimeFilter=z.infer<typeof timeFilterSchema>;
export const upcomingTime:GameTimeFilter={version:1,preset:"upcoming",overnight:false};
export function localDate(instant:Date,timeZone:string){const parts=Object.fromEntries(new Intl.DateTimeFormat("en-CA",{timeZone,year:"numeric",month:"2-digit",day:"2-digit"}).formatToParts(instant).map(p=>[p.type,p.value]));return `${parts.year}-${parts.month}-${parts.day}`;}
export function addDate(date:string,days:number){return new Date(Date.parse(date)+days*dayMs).toISOString().slice(0,10);}
export function validTimeHorizon(filter:GameTimeFilter,now:Date,timeZone:string){
 if(!timeFilterSchema.safeParse(filter).success)return false;
 if(!filter.startDate)return true;
 const today=localDate(now,timeZone),last=addDate(today,30);
 return filter.startDate>=today&&filter.startDate<=last&&(!filter.endDate||filter.endDate<=last);
}
export function matchesGameTime(startsAt:string,filter:GameTimeFilter,now:Date,timeZone:string){
 const instant=new Date(startsAt),ms=instant.getTime();if(ms<now.getTime()||ms>=now.getTime()+30*dayMs)return false;
 let day=localDate(instant,timeZone);
 const clock=new Intl.DateTimeFormat("en-GB",{timeZone,hour:"2-digit",minute:"2-digit",hourCycle:"h23"}).format(instant).split(":").map(Number);
 const minute=clock[0]*60+clock[1];
 if(filter.startMinute!==undefined&&filter.endMinute!==undefined){
  if(filter.overnight){if(minute>=filter.startMinute){}else if(minute<filter.endMinute)day=addDate(day,-1);else return false;}
  else if(minute<filter.startMinute||minute>=filter.endMinute)return false;
 }
 const today=localDate(now,timeZone),weekday=new Date(today).getUTCDay(),saturday=addDate(today,weekday===0?-1:6-weekday);
 if(filter.preset==="upcoming")return true;
 if(filter.preset==="today")return day===today;
 if(filter.preset==="tomorrow")return day===addDate(today,1);
 if(filter.preset==="weekend")return day>=saturday&&day<addDate(saturday,2);
 return day>=filter.startDate!&&day<addDate(filter.endDate??filter.startDate!,1);
}
const timeZoneSchema=z.string().max(80).refine(value=>{try{new Intl.DateTimeFormat("en",{timeZone:value});return true;}catch{return false;}});
export const availabilitySchema=z.strictObject({version:z.literal(1),timeZone:timeZoneSchema,flexible:z.boolean(),intervals:z.array(z.strictObject({day:z.number().int().min(1).max(7),start:z.number().int().min(0).max(1439),end:z.number().int().min(0).max(1440),overnight:z.boolean()})).max(28)})
 .refine(v=>v.flexible?v.intervals.length===0:v.intervals.length>0&&v.intervals.every(i=>i.start!==i.end&&i.overnight===(i.end<i.start)));
export type WeeklyAvailability=z.infer<typeof availabilitySchema>;
export function canonicalAvailability(value:WeeklyAvailability):WeeklyAvailability{return {...value,intervals:[...value.intervals].sort((a,b)=>a.day-b.day||a.start-b.start||a.end-b.end)};}
// Evaluate the same actual instants in both zones, including different local weekdays/DST.
export function availabilityOverlap(a:WeeklyAvailability|null|undefined,b:WeeklyAvailability|null|undefined,anchor=new Date()):"overlap"|"none"|"unknown"{
 if(!a||!b)return "unknown";if(a.flexible||b.flexible)return "overlap";
 const formatters=new Map([a.timeZone,b.timeZone].map(timeZone=>[timeZone,new Intl.DateTimeFormat("en-CA",{timeZone,weekday:"short",hour:"2-digit",minute:"2-digit",hourCycle:"h23"})]));
 const active=(value:WeeklyAvailability,instant:Date)=>{
  const parts=Object.fromEntries(formatters.get(value.timeZone)!.formatToParts(instant).map(p=>[p.type,p.value])),day=["Mon","Tue","Wed","Thu","Fri","Sat","Sun"].indexOf(parts.weekday)+1,minute=Number(parts.hour)*60+Number(parts.minute);
  return value.intervals.some(i=>i.overnight?(i.day===day&&minute>=i.start||i.day%7+1===day&&minute<i.end):i.day===day&&minute>=i.start&&minute<i.end);
 };
 // Input resolution is minutes. Start on a minute boundary, never infer hours from legacy presets.
 const start=Math.floor(anchor.getTime()/60000)*60000;
 for(let offset=0;offset<7*1440;offset++){const instant=new Date(start+offset*60000);if(active(a,instant)&&active(b,instant))return "overlap";}
 return "none";
}
