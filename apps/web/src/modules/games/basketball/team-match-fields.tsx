"use client";

import { useState } from "react";
import { basketballV5Vi as copy } from "@/i18n/basketball-v5-vi";
import { basketballAccess, basketballCourts, type BasketballMatchRules } from "./plan";

const field = "min-h-11 w-full min-w-0 rounded-lg border border-slate-300 bg-white px-3 py-2";

export function BasketballTeamMatchFields({ format, initial }: { format: string; initial?: BasketballMatchRules }) {
  const [court, setCourt] = useState(initial?.court ?? "half");
  const [ending, setEnding] = useState(initial?.round.kind ?? "host");
  return <fieldset className="grid gap-3 rounded-lg border border-slate-200 p-3">
    <legend className="px-1 font-semibold text-sm">{copy.roundRules}</legend>
    <label className="grid gap-1 text-sm">{copy.court}
      <select className={field} name="basketball_court_kind" value={format==="5v5"?"full":court}
        onChange={event=>setCourt(event.target.value==="full"?"full":"half")}>
        {basketballCourts.filter(value=>format!=="5v5" || value==="full").map(value=><option key={value} value={value}>{copy.courts[value]}</option>)}
      </select>
    </label>
    <label className="grid gap-1 text-sm">{copy.access}
      <select className={field} name="basketball_access" defaultValue={initial?.access ?? "unknown"}>
        {basketballAccess.map(value=><option key={value} value={value}>{copy.accessOptions[value]}</option>)}
      </select>
    </label>
    <label className="grid gap-1 text-sm">{copy.ending}
      <select className={field} name="basketball_end" value={ending} onChange={event=>{
        const value=event.target.value;
        if(value==="host"||value==="minutes"||value==="points")setEnding(value);
      }}>
        {Object.entries(copy.endings).map(([value,label]) => <option key={value} value={value}>{label}</option>)}
      </select>
    </label>
    {ending!=="host"&&<label className="grid gap-1 text-sm">{ending==="points"?copy.points:copy.minutes}
      <input className={field} name="basketball_end_value" type="number" defaultValue={initial?.round.value??undefined}
        min={1} max={ending==="points"?100:120} required />
    </label>}
  </fieldset>;
}
