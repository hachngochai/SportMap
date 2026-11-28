"use client";
import {useState} from "react";
import {FilterDialog} from "@/modules/ui/filter-dialog";
import {discoveryV2Vi as copy} from "@/i18n/discovery-v2-vi";
import {timeDomainVi} from "@/i18n/time-domain-vi";
import {TimeFields,minuteText} from "./time-fields";
import {validTimeHorizon,upcomingTime,type GameTimeFilter} from "./time-domain";
export {timeSummary} from "./time-summary";
export function TimePicker({value,now,timeZone,onApply,onCancel,returnFocus}:{value:GameTimeFilter|undefined;now:string;timeZone:string;onApply:(value:GameTimeFilter|undefined)=>void;onCancel:()=>void;returnFocus?:HTMLElement|null}){
 const [draft,setDraft]=useState<GameTimeFilter>(()=>structuredClone(value??upcomingTime));
 return <FilterDialog title={copy.time} className="time-picker" canApply={validTimeHorizon(draft,new Date(now),timeZone)} applyLabel={copy.applyTime} returnFocus={returnFocus} onCancel={onCancel} onApply={()=>onApply(draft.preset==="upcoming"&&draft.startMinute===undefined?undefined:draft)}><TimeFields value={draft} onChange={setDraft} now={now} timeZone={timeZone} compact/></FilterDialog>;
}
