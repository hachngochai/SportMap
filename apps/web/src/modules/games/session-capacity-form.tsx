"use client";

import { startTransition, useActionState, useState } from "react";
import { unstable_rethrow } from "next/navigation";
import { participationVi } from "@/i18n/participation-vi";
import { sessionCapacityVi as copy } from "@/i18n/session-capacity-vi";
import { changeSessionCapacity, type CapacityOutcome } from "./session-capacity-actions";
import { SessionCapacityFields } from "./session-capacity-fields";
import type { ManagedCapacity } from "./session-capacity";

export function SessionCapacityForm({ gameId, current, requestId }: {
  gameId: string; current: ManagedCapacity; requestId: string;
}) {
  const [confirmed, setConfirmed] = useState(false);
  const [status, action, pending] = useActionState(async (previous: CapacityOutcome | null, form: FormData) => {
    try {
      const result = await changeSessionCapacity(previous, form);
      if (result === "rescheduled") setConfirmed(false);
      return result;
    } catch (error) {
      unstable_rethrow(error);
      return "error";
    }
  }, null);
  const message = status === "rescheduled" ? participationVi.schedule.updated
    : status && status !== "invalid_capacity" ? participationVi.schedule.messages[status] : null;
  return <form className="mt-4 grid max-w-2xl gap-3"
    onSubmit={event => {
      event.preventDefault();
      if (pending) return;
      const form = new FormData(event.currentTarget);
      startTransition(() => action(form));
    }}>
    <input name="target_game" type="hidden" value={gameId} />
    <input name="request_id" type="hidden" value={requestId} />
    <input name="expected_revision" type="hidden" value={current.revision} />
    <p className="text-sm font-medium">{copy.allocated(current.allocated, current.openSlots)}</p>
    <SessionCapacityFields openSlots={current.openSlots} allocated={current.allocated}
      existing={current.plan ?? undefined} invalid={status === "invalid_capacity"} />
    <label className="flex min-h-11 items-center gap-2 text-sm">
      <input type="checkbox" name="confirm" required checked={confirmed} onChange={event => setConfirmed(event.target.checked)} />
      {copy.confirm}
    </label>
    <button type="submit" className="filter-button justify-self-start" disabled={pending || status === "stale"}>{copy.save}</button>
    {message && <p role="status" className="text-sm">{message}</p>}
  </form>;
}
