"use client";

import { useActionState } from "react";
import { participationVi } from "@/i18n/participation-vi";
import { cancellationReasons } from "./lifecycle";
import { cancelGame } from "./lifecycle-actions";

export function CancelForm({ gameId }: { gameId: string }) {
  const [status, action, pending] = useActionState(cancelGame, null);
  const copy = participationVi.lifecycle;

  return (
    <details className="mt-3 border-t border-slate-100 pt-2">
      <summary className="cursor-pointer text-sm font-semibold text-red-800">{copy.cancel}</summary>
      <form action={action} className="mt-3 grid gap-3 text-sm">
        <input type="hidden" name="gameId" value={gameId} />
        <label className="grid gap-1">
          {copy.reason}
          <select required name="reason" defaultValue="" className="rounded-lg border border-slate-300 px-3 py-2">
            <option value="" disabled>{copy.chooseReason}</option>
            {cancellationReasons.map((reason) => <option key={reason} value={reason}>{copy.reasons[reason]}</option>)}
          </select>
        </label>
        <label className="flex items-start gap-2">
          <input className="mt-1" type="checkbox" name="confirm" required />{copy.confirm}
        </label>
        <button type="submit" className="sm-btn-danger justify-self-start" disabled={pending}>{copy.cancelSubmit}</button>
        {status && <p role="status">{copy.feedback[status]}</p>}
      </form>
    </details>
  );
}
