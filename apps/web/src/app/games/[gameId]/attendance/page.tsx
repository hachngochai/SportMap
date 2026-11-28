import { PageBackButton } from "@/app/page-back-button";
import Link from "next/link";
import { productVi } from "@/i18n/product-vi";
import { notFound } from "next/navigation";
import { coreVi as copy } from "@/i18n/core-vi";
import { requireUser } from "@/modules/auth/guard";
import { completeGame, recordAttendance } from "@/modules/trust/core-actions";
import { sessionLocationsEnabled } from "@/config/session-locations";
import { activityDeparture } from "@/modules/games/activity-departure";
import { ActivityDeparturePanel } from "@/modules/games/activity-departure-panel";
import { sessionExpenseVi } from "@/i18n/session-expense-vi";
import { AttendanceReviewPanel } from "@/modules/trust/attendance-review-panel";
import { attendanceCaseOutcome, attendanceCaseState } from "@/modules/trust/attendance-review";

type Sheet = { title: string; mine: boolean; completed: boolean; can_complete: boolean; can_edit: boolean;
  players: { id: string; mine: boolean; alias: string; host_present: boolean | null; player_present: boolean | null; note: string | null }[] };

export default async function AttendancePage({ params, searchParams }: {
  params: Promise<{ gameId: string }>; searchParams: Promise<{ error?: string; saved?: string; departure?: string; case?: string }>;
}) {
  const { gameId } = await params;
  if (!/^[a-zA-Z0-9-]{1,80}$/.test(gameId)) notFound();
  const { client } = await requireUser("/games/" + gameId + "/attendance");
  const [attendance, sessionPlans] = await Promise.all([
    client.rpc("sportmap_attendance_sheet", { target_game: gameId }),
    sessionLocationsEnabled(),
  ]);
  const { data, error } = attendance;
  if (error) throw new Error("Unable to load attendance.");
  if (!data) notFound();
  const sheet = data as Sheet;
  const afterStart = sheet.can_complete || sheet.completed;
  const [outdoor, review] = await Promise.all([
    sessionPlans && afterStart ? client.rpc("sportmap_activity_departures", { target_game: gameId }) : null,
    sessionPlans && afterStart && !sheet.mine ? client.rpc("sportmap_attendance_case_status", { target_game: gameId }) : null,
  ]);
  if (outdoor?.error) throw new Error("Unable to load departure reports.");
  if (review?.error) throw new Error("Unable to load attendance review.");
  const feedback = await searchParams;
  const departure = outdoor?.data ? activityDeparture.parse(outdoor.data) : null;
  const cases = review?.data ? attendanceCaseState.parse(review.data) : null;
  const stateLabel = (value: boolean | null) => value === null ? copy.unknown : value ? copy.present : copy.absent;
  return (
    <main className="mx-auto max-w-2xl px-4 py-8 sm:px-6">
      <PageBackButton href="/my-games" label={productVi.sections.activity} />
      <h1 className="mt-3 text-2xl font-bold">{sheet.title}</h1>
      {departure && <ActivityDeparturePanel game={gameId} state={departure} failed={feedback.departure === "error"} />}
      {sessionPlans && afterStart && <Link prefetch={false} href={"/games/" + gameId + "/expenses"} className="sm-action-link mt-2">
        {sessionExpenseVi.heading}
      </Link>}
      <h2 className="mt-2 font-semibold">{copy.attendance}</h2>
      <p className="mt-2 text-sm text-slate-600">{copy.attendanceHelp}</p>
      {feedback.error && <p role="alert" className="mt-3 text-red-800">{copy.failed}</p>}
      {feedback.saved && <p role="status" className="mt-3 text-emerald-800">{copy.saved}</p>}
      {sheet.completed ? <p className="mt-4 text-sm font-semibold text-emerald-800">{copy.completed}</p> : (
        sheet.mine && sheet.can_complete ? <form action={completeGame} className="mt-4 grid gap-3 rounded-xl border border-slate-200 bg-white p-4">
          <input type="hidden" name="game" value={gameId} />
          <label className="flex gap-2 text-sm"><input type="checkbox" required name="confirm" />{copy.completeConfirm}</label>
          <button className="primary-button justify-self-start">{copy.complete}</button>
        </form> : <p className="mt-4 text-sm text-slate-600">{copy.completeWait}</p>
      )}
      {sheet.completed && !sheet.can_edit && <p className="mt-3 text-sm text-slate-600">{copy.attendanceClosed}</p>}
      {sheet.completed && <ul className="mt-4 grid gap-3">
        {sheet.players.map(player => <li key={player.id} className="rounded-xl border border-slate-200 bg-white p-4">
          <h3 className="font-semibold">{player.alias}</h3>
          <p className="mt-2 text-sm text-slate-600">{copy.hostSays} · {stateLabel(player.host_present)}</p>
          <p className="text-sm text-slate-600">{copy.playerSays} · {stateLabel(player.player_present)}</p>
          {player.host_present !== null && player.player_present !== null && player.host_present !== player.player_present && <p className="mt-2 text-sm text-amber-800">{copy.disputed}</p>}
          {player.note && <p className="mt-2 wrap-anywhere whitespace-pre-wrap text-sm">{player.note}</p>}
          {sheet.can_edit && <form action={recordAttendance} className="mt-3 grid gap-2">
            <input type="hidden" name="game" value={gameId} /><input type="hidden" name="player" value={player.id} />
            {!sheet.mine && <label className="grid gap-1 text-sm">{copy.explanation}
              <textarea name="note" maxLength={250} rows={2} defaultValue={player.note ?? ""} className="rounded-lg border border-slate-300 bg-white px-3 py-2" />
            </label>}
            <div className="flex flex-wrap gap-2">
              <button className="filter-button" name="present" value="true">{copy.present}</button>
              <button className="filter-button" name="present" value="false">{copy.absent}</button>
            </div>
          </form>}
        </li>)}
      </ul>}
      {cases && <AttendanceReviewPanel game={gameId} state={cases} result={attendanceCaseOutcome.safeParse(feedback.case).data} />}
    </main>
  );
}
