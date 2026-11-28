import {timeDomainVi} from "@/i18n/time-domain-vi";
import type {GameTimeFilter} from "./time-domain";
const minuteText=(n:number)=>`${Math.floor(n/60).toString().padStart(2,"0")}:${(n%60).toString().padStart(2,"0")}`;
export function timeSummary(value:GameTimeFilter|undefined){
 if(!value)return timeDomainVi.presets.upcoming;
 let label:string=timeDomainVi.presets[value.preset];
 if(value.startDate){const day=(text:string)=>text.slice(8,10)+"/"+text.slice(5,7);label=day(value.startDate)+(value.endDate?"–"+day(value.endDate):"");}
 if(value.startMinute!==undefined&&value.endMinute!==undefined)label+=" · "+minuteText(value.startMinute)+"–"+minuteText(value.endMinute);
 return label;
}
