const weekdays={vi:["CN","Thứ 2","Thứ 3","Thứ 4","Thứ 5","Thứ 6","Thứ 7"],en:["Sun","Mon","Tue","Wed","Thu","Fri","Sat"]};
const formatters = new Map<string, Intl.DateTimeFormat>();
// Numeric parts + our own weekday copy avoid ICU/WebKit localized short-name differences during hydration.
export function formatGameTime(startsAt:string,timeZone:string,language:"vi"|"en"="vi",duration?:number){
 let formatter = formatters.get(timeZone);
 if (!formatter) {
   formatter = new Intl.DateTimeFormat("en-US",{
     timeZone,year:"numeric",month:"2-digit",day:"2-digit",hour:"2-digit",minute:"2-digit",hourCycle:"h23",
   });
   if (formatters.size >= 16) formatters.clear();
   formatters.set(timeZone, formatter);
 }
 const parts=(date:Date)=>Object.fromEntries(formatter.formatToParts(date).map(p=>[p.type,p.value]));
 const start=new Date(startsAt),p=parts(start),weekday=new Date(`${p.year}-${p.month}-${p.day}T12:00:00Z`).getUTCDay();
 let text=`${p.hour}:${p.minute} ${weekdays[language][weekday]}, ${Number(p.day)}/${Number(p.month)}`;
 if(duration!==undefined&&Number.isFinite(duration)&&duration>0){const end=parts(new Date(start.getTime()+duration*60000));text+=` – ${end.hour}:${end.minute}`;if(end.day!==p.day||end.month!==p.month||end.year!==p.year)text+=` (${Number(end.day)}/${Number(end.month)})`;}
 return text;
}
