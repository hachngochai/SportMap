"use client";

import { startTransition, useActionState, useState } from "react";
import { unstable_rethrow } from "next/navigation";
import { tennisV5Vi } from "@/i18n/tennis-v5-vi";
import { sessionCapacityVi } from "@/i18n/session-capacity-vi";
import { simultaneousCourtLimit } from "../court-plan";
import { CourtFields } from "../court-fields";
import { changeTennisCourts, type TennisCourtOutcome } from "./court-action";
import type { EditableTennisCourts } from "./plan";

const copy = tennisV5Vi.courtChange;
const number = "min-h-11 rounded-lg border border-slate-300 bg-white px-3 py-2";

export function EditTennisCourts({ gameId, state, requestId }: {
  gameId: string; state: EditableTennisCourts; requestId: string;
}) {
  const [count, setCount] = useState(state.courts.length);
  const [status,submit,pending] = useActionState(async (prior: TennisCourtOutcome | null, form: FormData) => {
    try { return await changeTennisCourts(prior, form); }
    catch (error) { unstable_rethrow(error); return "error" as const; }
  }, null);
  const maximum = Math.min(state.participantLimit, simultaneousCourtLimit(count, state.format));
  return <details className="mt-6 max-w-3xl border-t border-slate-200 pt-3">
    <summary className="min-h-11 cursor-pointer py-2 font-semibold">{copy.heading}</summary>
    <form className="grid gap-3" onSubmit={event => {
      event.preventDefault();
      if (pending) return;
      const fields = new FormData(event.currentTarget);
      startTransition(() => submit(fields));
    }}>
      <input type="hidden" name="target_game" value={gameId} />
      <input type="hidden" name="request_id" value={requestId} />
      <input type="hidden" name="expected_revision" value={state.revision} />
      <CourtFields sport="tennis" initial={state.courts} format={state.format} onCount={setCount} maximum={state.fourth ? 1 : 16} />
      <label className="grid gap-1 text-sm font-semibold">{tennisV5Vi.courtTime}
        <input type="number" name="slot_duration" defaultValue={state.duration} min={15} max={720} className={number} required />
      </label>
      <label className="grid gap-1 text-sm font-semibold">{sessionCapacityVi.simultaneous}
        <input type="number" name="playing" defaultValue={state.simultaneous} min={state.fourth ? 4 : 1}
          max={maximum} readOnly={state.fourth} className={number} required />
      </label>
      <label className="flex min-h-11 items-center gap-2 text-sm">
        <input type="checkbox" name="confirm_terms" required />{copy.confirm}
      </label>
      {status && <p role={status === "rescheduled" || status === "unchanged" ? "status" : "alert"} className="text-sm">{copy[status]}</p>}
      <button type="submit" className="primary-button justify-self-start" disabled={pending || status === "stale" || status === "rescheduled"}>{copy.submit}</button>
    </form>
  </details>;
}
