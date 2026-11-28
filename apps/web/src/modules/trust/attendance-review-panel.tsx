import Link from "next/link";
import { coreVi } from "@/i18n/core-vi";
import { attendanceReviewVi as copy } from "@/i18n/attendance-review-vi";
import type { AttendanceCaseOutcome, AttendanceCaseQueue, AttendanceCaseState } from "./attendance-review";
import { resolveAttendanceCase } from "./attendance-review-actions";
import { AttendanceCaseForm } from "./attendance-case-form";

const noteField = "w-full min-w-0 rounded-lg border border-slate-300 bg-white px-3 py-2";

export function AttendanceReviewPanel({ game, state, result }: { game: string; state: AttendanceCaseState; result?: AttendanceCaseOutcome }) {
  if (!state.canReport && !state.cases.length) return null;
  const kinds = state.disputed ? ["disputed", "host-absent"] as const : ["host-absent"] as const;
  return <section id="attendance-review" aria-labelledby="attendance-review-title" className="mt-4 grid gap-3 scroll-mt-24 rounded-xl border border-slate-200 bg-white p-4">
    <h2 id="attendance-review-title" className="font-semibold">{copy.heading}</h2>
    <p className="text-sm text-slate-700">{copy.help}</p>
    {result && <CaseStatus result={result} />}
    {state.cases.length > 0 && <ul className="grid gap-2">
      {state.cases.map(item => <li className="rounded-lg bg-slate-50 p-3 text-sm" key={item.kind}>
        <p className="font-semibold">{copy.kinds[item.kind]}</p>
        <p>{copy.states[item.resolution ?? "pending"]}</p>
        {item.reviewNote && <p className="mt-1 wrap-anywhere">{item.reviewNote}</p>}
      </li>)}
    </ul>}
    {state.canReport && kinds.filter(kind => !state.cases.some(item => item.kind === kind)).map(kind =>
      <details key={kind} className="rounded-lg border border-slate-200 px-3">
        <summary className="min-h-11 cursor-pointer py-3 text-sm font-semibold">{copy.kinds[kind]}</summary>
        {kind === "host-absent" && <p className="text-sm text-slate-700">{copy.hostHelp}</p>}
        <AttendanceCaseForm game={game} kind={kind} request={crypto.randomUUID()} />
      </details>)}
  </section>;
}

function CaseStatus({ result, moderation }: { result: AttendanceCaseOutcome; moderation?: boolean }) {
  const success = result === "saved" || result === "already_filed";
  const message = result === "saved" ? moderation ? copy.reviewed : copy.submitted : copy[result];
  return <p role={success ? "status" : "alert"} className={success ? "text-sm text-emerald-800" : "text-sm text-rose-800"}>{message}</p>;
}

export function AttendanceCasesQueue({ rows, result }: { rows: AttendanceCaseQueue; result?: AttendanceCaseOutcome }) {
  const marked = (value: boolean | null) => value === null ? coreVi.unknown : value ? coreVi.present : coreVi.absent;
  return <section id="attendance-cases" aria-labelledby="attendance-cases-title" className="mt-5 grid gap-3 scroll-mt-24">
    <h2 id="attendance-cases-title" className="text-xl font-bold">{copy.queue}</h2>
    {result && <CaseStatus result={result} moderation />}
    {rows.length === 0 && <p className="text-sm">{copy.emptyQueue}</p>}
    {rows.map(row => <article key={row.id} className="grid gap-2 rounded-xl border border-slate-200 bg-white p-4">
      <h3 className="font-semibold">{copy.kinds[row.kind]}</h3>
      <Link prefetch={false} className="sm-action-link justify-self-start" href={"/games/" + row.game}>{row.title}</Link>
      {row.kind === "disputed" && <p className="text-sm">{coreVi.hostSays} · {marked(row.host)}. {coreVi.playerSays} · {marked(row.player)}.</p>}
      <p className="whitespace-pre-wrap wrap-anywhere text-sm">{row.note}</p>
      <form action={resolveAttendanceCase} className="grid gap-2">
        <input type="hidden" name="case" value={row.id} />
        <label className="grid gap-1 text-sm">{copy.reviewReason}<textarea name="note" rows={2} required minLength={5} maxLength={250} className={noteField} /></label>
        <div className="flex flex-wrap gap-2">
          <button className="primary-button min-h-11" name="decision" value="void">{copy.exclude}</button>
          <button className="filter-button min-h-11" name="decision" value="dismissed">{copy.dismiss}</button>
        </div>
      </form>
    </article>)}
  </section>;
}
