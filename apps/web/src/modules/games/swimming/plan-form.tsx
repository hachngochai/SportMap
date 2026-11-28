"use client";

import { startTransition, useActionState } from "react";
import { unstable_rethrow } from "next/navigation";
import { swimmingV5Vi } from "@/i18n/swimming-v5-vi";
import { SwimmingPoolFields } from "./plan-fields";
import { changeSwimmingPoolPlan, type SwimmingPlanStatus } from "./plan-actions";
import type { EditableSwimmingPoolPlan } from "./plan";

export function EditSwimmingPoolPlan({ gameId, requestId, state }: { gameId: string; requestId: string; state: EditableSwimmingPoolPlan }) {
  const [status, action, pending] = useActionState(async (prior: SwimmingPlanStatus | null, form: FormData) => {
    try {
      return await changeSwimmingPoolPlan(prior, form);
    } catch (error) {
      unstable_rethrow(error);
      return "error" as const;
    }
  }, null);
  const copy = swimmingV5Vi.revision;
  return <details className="mt-6 max-w-3xl border-t border-slate-200 pt-3">
    <summary className="min-h-11 cursor-pointer py-2 font-semibold">{copy.heading}</summary>
    <form className="grid gap-3" onSubmit={event => {
      event.preventDefault();
      if (pending) return;
      const data = new FormData(event.currentTarget);
      startTransition(() => action(data));
    }}>
      <input type="hidden" name="target_game" value={gameId} />
      <input type="hidden" name="request_id" value={requestId} />
      <input type="hidden" name="expected_revision" value={state.revision} />
      <SwimmingPoolFields program={state.plan.program} initial={state.plan} initialGroupId={requestId} format={state.format} invalid={status === "invalid"} />
      <label className="flex min-h-11 items-center gap-2 text-sm"><input type="checkbox" name="confirm" required />{copy.confirm}</label>
      {status && <p role={status === "rescheduled" || status === "unchanged" ? "status" : "alert"} className="text-sm">{copy[status]}</p>}
      <button type="submit" disabled={pending || status === "stale" || status === "rescheduled"} className="primary-button justify-self-start">
        {copy.submit}
      </button>
    </form>
  </details>;
}
