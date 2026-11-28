"use client";

import { startTransition, useActionState, useState } from "react";
import { unstable_rethrow } from "next/navigation";
import { billiardsV5Vi as copy } from "@/i18n/billiards-v5-vi";
import { sessionCapacityVi } from "@/i18n/session-capacity-vi";
import { domainCopy, sportDomain } from "../sport-domain";
import { billiardsDiscipline, type EditableBilliardsPlan } from "./plan";
import { BilliardsPlanFields } from "./plan-fields";
import { changeBilliardsPlan, type BilliardsWriteState } from "./plan-actions";

const field = "min-h-11 w-full min-w-0 rounded-lg border border-slate-300 bg-white px-3 py-2";

export function EditBilliardsPlan({ gameId, state, requestId }: { gameId: string; state: EditableBilliardsPlan; requestId: string }) {
  const [format, setFormat] = useState(state.format);
  const [count, setCount] = useState(state.plan.tables.length);
  const [status, action, pending] = useActionState(async (prior: BilliardsWriteState | null, form: FormData) => {
    try {
      return await changeBilliardsPlan(prior, form);
    } catch (error) {
      unstable_rethrow(error);
      return "error" as const;
    }
  }, null);
  const discipline = billiardsDiscipline(format);
  const formatChangedDisciplines = discipline !== state.plan.discipline;
  const duel = state.plan.program === "duel";
  return <details className="mt-6 max-w-3xl border-t border-slate-200 pt-3">
    <summary className="min-h-11 cursor-pointer py-2 font-semibold">{copy.revision.heading}</summary>
    <form className="grid gap-3" onSubmit={event => {
      event.preventDefault();
      if (pending) return;
      const data = new FormData(event.currentTarget);
      startTransition(() => action(data));
    }}>
      <input type="hidden" name="target_game" value={gameId} />
      <input type="hidden" name="request_id" value={requestId} />
      <input type="hidden" name="expected_revision" value={state.revision} />
      <label className="grid gap-1 text-sm font-semibold">{domainCopy.format}
        <select name="format_id" className={field} value={format} onChange={event => {
          const next = event.target.value;
          if (billiardsDiscipline(next) !== discipline) setCount(billiardsDiscipline(next) === state.plan.discipline ? state.plan.tables.length : 1);
          setFormat(next);
        }}>
          {sportDomain("billiards")?.disciplines.map(item => <optgroup key={item.id} label={item.label}>
            {item.formats.map(option => <option key={option.id} value={option.id}>{option.label}</option>)}
          </optgroup>)}
        </select>
      </label>
      <BilliardsPlanFields discipline={discipline} program={state.plan.program} initial={formatChangedDisciplines ? undefined : state.plan}
        key={discipline} onTables={setCount} />
      <label className="grid gap-1 text-sm font-semibold">{copy.duration}
        <input name="duration" type="number" min={15} max={720} defaultValue={state.duration ?? undefined} className={field} />
        <span className="text-xs font-normal text-slate-600">{copy.durationHelp}</span>
      </label>
      {duel ? <input type="hidden" name="playing" value="2" /> : <label className="grid gap-1 text-sm font-semibold">
        {sessionCapacityVi.simultaneous}
        <input name="playing" type="number" min={1} max={Math.min(state.maximum, count * 2)} defaultValue={state.playing} required className={field} />
      </label>}
      <label className="flex min-h-11 items-center gap-2 text-sm">
        <input name="confirm" type="checkbox" required />{copy.revision.confirm}
      </label>
      {status && <p role={status === "rescheduled" || status === "unchanged" ? "status" : "alert"} className="text-sm">{copy.revision[status]}</p>}
      <button type="submit" className="primary-button justify-self-start" disabled={pending || status === "stale" || status === "rescheduled"}>
        {copy.revision.submit}
      </button>
    </form>
  </details>;
}
