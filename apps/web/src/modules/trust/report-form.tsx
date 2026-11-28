"use client";

import { useActionState } from "react";
import { safetyVi as copy } from "@/i18n/safety-vi";
import { reportContent } from "./actions";
import { coverReportReasons, reportReasons, type ReportKind } from "./reports";

export function ReportForm({ kind, id }: { kind: ReportKind; id: string }) {
  const [status, action, busy] = useActionState(reportContent, null);
  const isCover = kind === "game_cover";

  return (
    <details className="mt-3 text-sm">
      <summary className="cursor-pointer font-semibold text-slate-600">{isCover ? copy.reportCover : copy.report}</summary>
      <form action={action} className="mt-2 grid max-w-sm gap-2 rounded-lg border border-slate-200 bg-white p-3">
        <input type="hidden" name="kind" value={kind} />
        <input type="hidden" name="id" value={id} />
        <p className="text-xs text-slate-600">{copy.help}</p>
        <label className="grid gap-1 font-semibold">{copy.reason}
          <select name="reason" required defaultValue="" disabled={busy || status === "saved"} className="rounded-lg border border-slate-300 bg-white px-2 py-2 font-normal">
            <option value="" disabled>{copy.choose}</option>
            {(isCover ? coverReportReasons : reportReasons).map((reason) => <option key={reason} value={reason}>{copy.reasons[reason]}</option>)}
          </select>
        </label>
        <button className="filter-button justify-self-start" disabled={busy || status === "saved"}>{busy ? copy.sending : copy.submit}</button>
        {status && <p role={status === "saved" ? "status" : "alert"}>{copy[status]}</p>}
      </form>
    </details>
  );
}
