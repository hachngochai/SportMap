"use client";

import { useActionState } from "react";
import { unstable_rethrow } from "next/navigation";
import { attendanceReviewVi as copy } from "@/i18n/attendance-review-vi";
import { submitAttendanceCase } from "./attendance-review-actions";
import type { AttendanceCaseKind, AttendanceCaseOutcome } from "./attendance-review";

export function AttendanceCaseForm({ game, kind, request }: { game: string; kind: AttendanceCaseKind; request: string }) {
  const [status, submit, pending] = useActionState(async (previous: AttendanceCaseOutcome | null, form: FormData) => {
    try {
      return await submitAttendanceCase(previous, form);
    } catch (error) {
      unstable_rethrow(error);
      return "error" as const;
    }
  }, null);
  const error = status && status !== "saved" && status !== "already_filed";
  const messageId = "attendance-case-" + kind + "-feedback";
  return <form action={submit} onReset={event => event.preventDefault()} className="grid gap-2 pb-3">
    <input type="hidden" name="game" value={game} />
    <input type="hidden" name="request" value={request} />
    <input type="hidden" name="kind" value={kind} />
    <label className="grid gap-1 text-sm">{copy.label}
      <textarea name="note" rows={3} required minLength={5} maxLength={250}
        aria-invalid={status === "invalid" || undefined} aria-describedby={status ? messageId : undefined}
        className="w-full min-w-0 rounded-lg border border-slate-300 bg-white px-3 py-2" />
    </label>
    {status && <p id={messageId} role={error ? "alert" : "status"} className={error ? "text-sm text-rose-800" : "text-sm text-emerald-800"}>
      {status === "saved" ? copy.submitted : copy[status]}
    </p>}
    <button disabled={pending} className="filter-button min-h-11 justify-self-start">{copy.submit}</button>
  </form>;
}
