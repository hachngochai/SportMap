"use client";

import { useState } from "react";
import { badmintonVi as copy } from "@/i18n/badminton-vi";
import { CourtFields } from "../court-fields";
import { badmintonEvents, badmintonProvider, badmintonScores, badmintonShuttleFee, badmintonShuttles,
  defaultBadmintonPlan, type BadmintonPlan } from "./plan";

const field = "min-h-11 w-full min-w-0 rounded-lg border border-slate-300 bg-white px-3 py-2";

function Options<const T extends string>({ name, label, values, copy, initial }: {
  name: string; label: string; values: readonly T[]; copy: Record<T, string>; initial: T;
}) {
  return <label className="grid min-w-0 gap-1 text-sm font-semibold">{label}
    <select className={field} name={name} defaultValue={initial}>
      {values.map(value => <option key={value} value={value}>{copy[value]}</option>)}
    </select>
  </label>;
}

export function BadmintonPlanFields({ format, initial, onCourtsChange, invalid }: {
  format: string; initial?: BadmintonPlan; onCourtsChange: (count: number) => void; invalid?: boolean;
}) {
  const [base] = useState(initial ?? defaultBadmintonPlan(format));
  const singles = format === "singles";
  return <fieldset className="grid gap-3 rounded-lg border border-slate-300 p-3">
    <legend className="px-1 text-sm font-semibold">{copy.setup}</legend>
    <CourtFields sport="badminton" initial={base.courts} format={format} onCount={onCourtsChange} invalid={invalid} />
    {!singles && <div className="grid grid-cols-2 gap-2">
      <Options name="badminton_mode" label={copy.partners} values={["fixed", "rotation"]} copy={copy.modes} initial={base.mode === "fixed" ? "fixed" : "rotation"} />
      <Options name="badminton_event" label={copy.event} values={badmintonEvents} copy={copy.events} initial={base.event} />
    </div>}
    <label className="flex min-h-11 items-center gap-2 text-sm">
      <input type="checkbox" name="badminton_guide" defaultChecked={base.hostGuides} />{copy.guides}
    </label>
    <label className="flex min-h-11 items-center gap-2 text-sm">
      <input type="checkbox" name="badminton_partial" defaultChecked={base.partialAttendance} />{copy.partial}
    </label>
    <details>
      <summary className="min-h-11 cursor-pointer py-2 text-sm font-semibold">{copy.gear}</summary>
      <div className="grid gap-2 sm:grid-cols-2">
        <Options name="badminton_score" label={copy.score} values={badmintonScores} copy={copy.scores} initial={base.score} />
        <Options name="badminton_shuttle" label={copy.shuttle} values={badmintonShuttles} copy={copy.shuttles} initial={base.shuttle} />
        <Options name="badminton_provider" label={copy.supplier} values={badmintonProvider} copy={copy.suppliers} initial={base.shuttleProvider} />
        <Options name="badminton_shuttle_fee" label={copy.shuttleFee} values={badmintonShuttleFee} copy={copy.shuttleFees} initial={base.shuttleFee} />
      </div>
      <label className="flex min-h-11 items-center gap-2 text-sm"><input type="checkbox" name="badminton_loan" defaultChecked={base.loanRackets} />{copy.loan}</label>
    </details>
    {invalid && <p id="badminton-plan-error" role="alert" className="text-sm text-rose-800">{copy.invalid}</p>}
  </fieldset>;
}
