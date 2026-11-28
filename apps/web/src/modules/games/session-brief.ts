import {z} from "zod";
import { badmintonPlan, type BadmintonPlan } from "./badminton/plan.ts";
import { pickleballPlan, type PickleballPlan } from "./pickleball/plan.ts";
import { tennisPlan, type TennisPlan } from "./tennis/plan.ts";
import { basketballPlan, type BasketballPlan } from "./basketball/plan.ts";
import { billiardsPlan, type BilliardsPlan } from "./billiards/plan.ts";
import { runningPlan, type RunningPlan } from "./running/plan.ts";
import { cyclingPlan, type CyclingPlan } from "./cycling/plan.ts";
import { swimmingPoolPlan, type SwimmingPoolPlan } from "./swimming/plan.ts";
const number=(min:number,max:number)=>z.number().finite().min(min).max(max);
export const costKinds=["unknown","free","shared","estimate"] as const;
const common={
 cost:z.enum(costKinds).optional(),amount:number(1,5000000).int().optional(),unit:z.enum(["person","session"]).optional(),
 duration:number(15,720).int().optional(),booking:z.enum(["unknown","host-confirmed"]).optional(),
};
const metrics={
 badminton:{badminton:badmintonPlan.optional()},
 tennis:{tennis:tennisPlan.optional()},
 basketball:{basketball:basketballPlan.optional()},
 billiards:{billiards:billiardsPlan.optional()},
 running:{running:runningPlan.optional(),distance_km:number(.5,200).optional(),pace_min:number(120,1800).int().optional(),pace_max:number(120,1800).int().optional(),multiple_paces:z.boolean().optional()},
 cycling:{cycling:cyclingPlan.optional(),distance_km:number(1,1000).optional(),speed_min:number(5,80).optional(),speed_max:number(5,80).optional(),regroup:z.boolean().optional()},
 swimming:{swimming:swimmingPoolPlan.optional()},
 pickleball:{pickleball:pickleballPlan.optional(),dupr_min:number(0,10).optional(),dupr_max:number(0,10).optional()},
};
export type SessionBrief=z.infer<z.ZodObject<typeof common>>&{
 badminton?:BadmintonPlan;
 pickleball?:PickleballPlan;
 tennis?:TennisPlan;
 basketball?:BasketballPlan;
 billiards?:BilliardsPlan;
 running?:RunningPlan;
 cycling?:CyclingPlan;
 swimming?:SwimmingPoolPlan;
 distance_km?:number;pace_min?:number;pace_max?:number;multiple_paces?:boolean;
 speed_min?:number;speed_max?:number;regroup?:boolean;dupr_min?:number;dupr_max?:number;
};
export function briefSchema(sport:string){
 return z.strictObject({...common,...(metrics[sport as keyof typeof metrics]??{})}).superRefine((brief,ctx)=>{
  const value=brief as SessionBrief;
  const fail=(key:string)=>ctx.addIssue({code:"custom",path:[key],message:"invalid"});
  if(value.cost==="estimate"){if(!value.amount)fail("amount");if(!value.unit)fail("unit");}
  else if(value.amount!==undefined||value.unit!==undefined)fail("amount");
  if(["running","cycling"].includes(sport)&&value.booking!==undefined)fail("booking");
  if(value.tennis&&value.duration===undefined)fail("duration");
  if(value.basketball&&value.booking!==undefined)fail("booking");
  if(value.billiards?.target===null&&value.duration===undefined)fail("duration");
  if(value.running&&[value.distance_km,value.pace_min,value.pace_max,value.multiple_paces,value.duration].some(item=>item!==undefined))fail("running");
  if(value.cycling&&[value.distance_km,value.speed_min,value.speed_max,value.regroup,value.duration].some(item=>item!==undefined))fail("cycling");
  if(value.swimming&&(value.duration!==undefined||value.booking!==undefined))fail("swimming");
  for(const [lo,hi] of [["pace_min","pace_max"],["speed_min","speed_max"],["dupr_min","dupr_max"]] as const){
   if((value[lo]===undefined)!==(value[hi]===undefined)||(value[lo]!==undefined&&value[hi]!==undefined&&value[lo]!>value[hi]!))fail(hi);
  }
 });
}
export const paceSeconds=(text:string)=>{
 const m=/^(\d{1,2}):([0-5]\d)$/.exec(text);return m?Number(m[1])*60+Number(m[2]):NaN;
};
export function briefFromForm(form:FormData){
 const entries=[...form.entries()].filter(([key,value])=>key.startsWith("brief-")&&value!=="");
 const value:Record<string,unknown>={};
 for(const [key,input] of entries){
  const name=key.slice(6);
  if(typeof input!=="string"||name in value){value.invalid=true;continue;}
  value[name]=["cost","unit","booking"].includes(name)?input
   :["multiple_paces","regroup"].includes(name)?input==="on"
   :["pace_min","pace_max"].includes(name)?paceSeconds(input)
   :/^\d{1,7}(\.\d{1,2})?$/.test(input)?Number(input):NaN;
 }
 return value;
}
