"use client";

import { useState } from "react";
import { simultaneousCourtLimit } from "./court-plan";
import { courtFieldsVi as copy } from "@/i18n/court-fields-vi";
import { billiardsV5Vi } from "@/i18n/billiards-v5-vi";

const field = "min-h-11 w-full min-w-0 rounded-lg border border-slate-300 bg-white px-3 py-2";

export function CourtFields({ sport, initial, format, onCount, invalid, maximum = 16, showLimit = true, resource = "court" }: {
  sport: string; initial: string[]; format: string; onCount: (count:number) => void; invalid?: boolean; maximum?: number; showLimit?: boolean;
  resource?: "court" | "table";
}) {
  const [countDraft,setCountDraft] = useState(String(initial.length));
  const [names,setNames] = useState(initial);
  const parsed = /^\d{1,2}$/.test(countDraft) ? Number(countDraft) : 0;
  const count = parsed >= 1 && parsed <= maximum ? parsed : names.length;
  const labels = resource === "table" ? {
    count: billiardsV5Vi.tableCount, labels: billiardsV5Vi.tableLabels, label: billiardsV5Vi.tableLabel,
    labelHelp: billiardsV5Vi.tableLabelHelp, limit: billiardsV5Vi.tableLimit,
  } : copy;
  return <>
    <label className="grid gap-1 text-sm font-semibold">{labels.count}
      <input name={sport+"_court_count"} className={field} type="number" min={1} max={maximum} value={countDraft} required
        aria-invalid={invalid} aria-describedby={invalid ? sport+"-plan-error" : undefined} onChange={event => {
          setCountDraft(event.target.value);
          const next = event.target.valueAsNumber;
          if (Number.isInteger(next) && next >= 1 && next <= maximum) onCount(next);
        }} />
      {showLimit&&<span className="text-xs font-normal text-slate-600">{labels.limit(simultaneousCourtLimit(count,format))}</span>}
    </label>
    <details>
      <summary className="min-h-11 cursor-pointer py-2 text-sm font-semibold">{labels.labels}</summary>
      <p className="mb-2 text-xs text-slate-600">{labels.labelHelp}</p>
      <div className="grid gap-2 sm:grid-cols-2">
        {Array.from({ length: count }, (_, index) => <label key={index} className="grid min-w-0 gap-1 text-sm">{labels.label(index+1)}
          <input name={sport+"_court"} maxLength={24} className={field} value={names[index] ?? ""} onChange={event => {
            const value = event.target.value;
            setNames(prior => Array.from({ length: Math.max(prior.length,count) }, (_,n) => n===index ? value : prior[n] ?? ""));
          }} />
        </label>)}
      </div>
    </details>
  </>;
}
