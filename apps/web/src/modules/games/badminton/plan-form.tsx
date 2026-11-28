"use client";

import { startTransition, useActionState, useState } from "react";
import { unstable_rethrow } from "next/navigation";
import { badmintonVi as copy } from "@/i18n/badminton-vi";
import { sessionCapacityVi } from "@/i18n/session-capacity-vi";
import { simultaneousCourtLimit } from "../court-plan";
import type { EditableBadmintonPlan } from "./plan";
import { saveBadmintonPlan, type BadmintonPlanOutcome } from "./plan-actions";
import { BadmintonPlanFields } from "./plan-fields";

export function EditBadmintonPlan({ gameId, requestId, current }: {
  gameId: string; requestId: string; current: EditableBadmintonPlan;
}) {
  const [courts, setCourts] = useState(current.plan.courts.length);
  const playingMax = Math.min(current.participantLimit, simultaneousCourtLimit(courts,current.format));
  const [status, action, pending] = useActionState(async (prior: BadmintonPlanOutcome | null, form: FormData) => {
    try {
      return await saveBadmintonPlan(prior, form);
    } catch (error) {
      unstable_rethrow(error);
      return "error" as const;
    }
  }, null);
  return <details className="mt-6 max-w-3xl border-t border-slate-200 pt-3">
    <summary className="min-h-11 cursor-pointer py-2 font-semibold">{copy.revise}</summary>
    <form className="mt-3 grid gap-3" onSubmit={event => {
      event.preventDefault();
      if (pending) return;
      const data = new FormData(event.currentTarget);
      startTransition(() => action(data));
    }}>
      <input type="hidden" name="target_game" value={gameId} />
      <input type="hidden" name="request_id" value={requestId} />
      <input type="hidden" name="expected_revision" value={current.revision} />
      <input type="hidden" name="format" value={current.format} />
      <BadmintonPlanFields format={current.format} initial={current.plan} onCourtsChange={setCourts} invalid={status === "invalid"} />
      <label className="grid gap-1 text-sm font-semibold">{sessionCapacityVi.simultaneous}
        <input type="number" name="playing" min={1} max={playingMax} required defaultValue={current.simultaneous}
          className="min-h-11 rounded-lg border border-slate-300 bg-white px-3 py-2" />
      </label>
      <label className="flex min-h-11 items-center gap-2 text-sm">
        <input type="checkbox" name="confirm" required />{copy.reviseConfirm}
      </label>
      {status && <p role={status === "rescheduled" || status === "unchanged" ? "status" : "alert"} className="text-sm">{copy.messages[status]}</p>}
      <button type="submit" className="primary-button justify-self-start" disabled={pending || status === "stale"}>{copy.save}</button>
    </form>
  </details>;
}
