import { formatGameTime } from "@/i18n/game-time";
import { PendingButton } from "@/app/pending-button";
import { outdoorRouteVi } from "@/i18n/outdoor-route-vi";
import type { ActivityDeparture } from "./activity-departure";
import { reportActivityDeparture } from "./activity-departure-actions";

export function ActivityDeparturePanel({ game, state, failed }: { game: string; state: ActivityDeparture; failed: boolean }) {
  const copy = outdoorRouteVi.departureReport;
  if (!state.canReport && !state.reported && state.reports.length === 0 && !failed) return null;
  return <section className="mb-4 mt-4 grid gap-2 border-y border-slate-200 py-3 text-sm" aria-label={copy.heading}>
    {failed && <p role="alert" className="text-rose-800">{copy.error}</p>}
    {state.reported ? <p role="status" className="font-semibold text-emerald-800">{copy.saved}</p> : state.canReport && <>
      <p>{copy.help}</p>
      <form action={reportActivityDeparture}>
        <input type="hidden" name="target_game" value={game} />
        <input type="hidden" name="expected_revision" value={state.revision} />
        <PendingButton className="primary-button">{copy.action}</PendingButton>
      </form>
    </>}
    {state.reports.length > 0 && <>
      <h2 className="font-semibold">{copy.seen}</h2>
      <ul className="grid gap-1">{state.reports.map(({ name, reportedAt }, index) => <li key={reportedAt + ":" + index}>
        {name} · <time dateTime={reportedAt}>{formatGameTime(reportedAt, state.timeZone)}</time>
      </li>)}</ul>
    </>}
  </section>;
}
