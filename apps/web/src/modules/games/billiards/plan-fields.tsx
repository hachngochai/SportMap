"use client";

import { useState } from "react";
import { billiardsV5Vi as copy } from "@/i18n/billiards-v5-vi";
import { CourtFields } from "../court-fields";
import { billiardsBreaks, billiardsCostBases, billiardsCues, handicapReceivers,
  type BilliardsDiscipline, type BilliardsPlan, type BilliardsProgram } from "./plan";

const field = "min-h-11 w-full min-w-0 rounded-lg border border-slate-300 bg-white px-3 py-2";

export function BilliardsPlanFields({ discipline, program, initial, onTables, invalid }: {
  discipline: BilliardsDiscipline; program: BilliardsProgram; initial?: BilliardsPlan; onTables: (count: number) => void; invalid?: boolean;
}) {
  const [handicap, setHandicap] = useState(!!initial?.handicap);
  const [target, setTarget] = useState(initial?.target?.toString() ?? "");
  const maximum = discipline === "pool" ? 20 : 200;
  const duel = program === "duel";
  const amountLimit = Math.min(maximum, Number(target)) - 1;
  return <fieldset className="grid gap-3 rounded-lg border border-slate-200 p-3">
    <legend className="px-1 text-sm font-semibold">{copy.setup}</legend>
    <input type="hidden" name="billiards_program" value={program} />
    <p className="text-sm font-semibold">{copy.formats[discipline]}</p>
    <CourtFields sport="billiards" resource="table" initial={initial?.tables ?? [""]} format="singles"
      maximum={duel ? 1 : 16} onCount={onTables} invalid={invalid} showLimit={!duel} />
    <div className="grid gap-2 sm:grid-cols-2">
      <label className="grid min-w-0 gap-1 text-sm font-semibold">{copy.target[discipline]}
        <input name="billiards_target" className={field} type="number" min={1} max={maximum}
          required={duel && handicap} value={target} onChange={event => setTarget(event.target.value)} />
        <span className="text-xs font-normal text-slate-600">{copy.timeOnly}</span>
      </label>
      {discipline === "pool" ? <label className="grid min-w-0 gap-1 text-sm font-semibold">{copy.breakRule}
        <select name="billiards_breaks" className={field} defaultValue={initial?.discipline === "pool" ? initial.breaks ?? "" : ""}>
          <option value="">{copy.breaks["at-table"]}</option>
          {billiardsBreaks.filter(item => item !== "at-table").map(value => <option key={value} value={value}>{copy.breaks[value]}</option>)}
        </select>
      </label> : <label className="grid min-w-0 gap-1 text-sm font-semibold">{copy.innings}
        <input name="billiards_innings" className={field} type="number" min={1} max={200}
          defaultValue={initial?.discipline === "carom" ? initial.innings ?? undefined : undefined} />
      </label>}
    </div>
    {program === "practice" && <label className="flex min-h-11 items-center gap-2 text-sm">
      <input name="billiards_guide" type="checkbox" defaultChecked={initial?.guide} />{copy.guide}
    </label>}
    {duel && <div className="grid gap-2 rounded-lg bg-slate-50 p-3">
      <label className="flex min-h-11 items-center gap-2 text-sm font-semibold">
        <input name="billiards_handicap" type="checkbox" checked={handicap} onChange={event => setHandicap(event.target.checked)} />
        {copy.handicap}
      </label>
      {handicap && <>
        <p className="text-xs text-slate-600">{copy.handicapHelp}</p>
        <label className="grid gap-1 text-sm font-semibold">{copy.recipient}
          <select name="billiards_receiver" className={field} defaultValue={initial?.handicap?.receiver ?? "opponent"}>
            {handicapReceivers.map(value => <option key={value} value={value}>{copy.receivers[value]}</option>)}
          </select>
        </label>
        <label className="grid gap-1 text-sm font-semibold">{copy.amount[discipline]}
          <input name="billiards_amount" className={field} type="number" min={1} max={Math.max(amountLimit, 1)}
            defaultValue={initial?.handicap?.amount} required />
        </label>
      </>}
    </div>}
    <details>
      <summary className="min-h-11 cursor-pointer py-2 text-sm font-semibold">{copy.details}</summary>
      <div className="grid gap-3">
        <div className="grid gap-1 text-sm font-semibold">
          <label htmlFor="billiards-cue">{copy.cueLabel}</label>
          <select id="billiards-cue" name="billiards_cue" className={field} defaultValue={initial?.cue ?? "unknown"}>
            {billiardsCues.map(value => <option key={value} value={value}>{copy.cues[value]}</option>)}
          </select>
        </div>
        <div className="grid gap-1 text-sm font-semibold">
          <label htmlFor="billiards-cost-basis">{copy.costBasis}</label>
          <select id="billiards-cost-basis" name="billiards_cost_basis" className={field} defaultValue={initial?.costBasis ?? "unknown"}>
            {billiardsCostBases.map(value => <option key={value} value={value}>{copy.costBases[value]}</option>)}
          </select>
        </div>
        <label className="grid gap-1 text-sm font-semibold">{copy.tableNotes}
          <textarea name="billiards_table_note" maxLength={240} rows={2} className={field} defaultValue={initial?.tableNote ?? ""} />
        </label>
      </div>
    </details>
    {invalid && <p id="billiards-plan-error" className="text-sm text-rose-800" role="alert">{copy.invalid}</p>}
  </fieldset>;
}
