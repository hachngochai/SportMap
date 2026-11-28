import { runningV5Vi as copy } from "@/i18n/running-v5-vi";
import { outdoorRouteVi } from "@/i18n/outdoor-route-vi";
import { OutdoorRouteDetails } from "../outdoor-route-details";
import type { RunningPlan } from "./plan";
import { runDistanceText, runPaceText, runSummary } from "./summary";

export function RunningDetails({ plan, showOverview = true }: { plan: RunningPlan; showOverview?: boolean }) {
  const logistics = [
    { label: outdoorRouteVi.water, value: plan.water },
    { label: outdoorRouteVi.parking, value: plan.parking },
    { label: outdoorRouteVi.gear, value: plan.gear },
  ].filter(item => item.value);
  return <div className="mt-4 grid gap-4">
    <section className="grid gap-2 border-t border-slate-200 pt-3 text-sm">
      <h2 className="font-bold">{copy.heading}</h2>
      {showOverview && <p className="font-semibold">{runSummary(plan)}</p>}
      {plan.goal.kind === "distance" && plan.goal.expectedMinutes !== null && <p>{copy.duration(plan.goal.expectedMinutes)}</p>}
      {plan.welcome && <p>{copy.welcome}{plan.runWalk && " · " + copy.runWalk}</p>}
      {plan.surface !== "unknown" && <p>{copy.surfaces[plan.surface]}</p>}
      {plan.elevation && <p>{copy.elevationValue(plan.elevation.meters)} · {plan.elevation.source}</p>}
      {plan.goal.kind === "groups" && <ul className="grid gap-2 sm:grid-cols-2">
        {plan.goal.groups.map(group => <li key={group.id} className="rounded-lg bg-slate-50 p-3">
          <p className="font-semibold">{group.label} · {runPaceText(group.pace)}</p>
          <p>{[group.distance && runDistanceText(group.distance), group.minutes !== null && copy.duration(group.minutes)].filter(Boolean).join(" · ")}</p>
          {group.lead && <p>{copy.pacer.replace(" (tùy chọn)", "")} · {group.lead}</p>}
          {group.quota !== null && <p>{copy.quotaValue(group.quota)}</p>}
        </li>)}
      </ul>}
      {plan.workout && <div className="rounded-lg bg-slate-50 p-3">
        <h3 className="font-semibold">{copy.workout}</h3>
        <p className="mt-1 whitespace-pre-wrap">{plan.workout.summary}</p>
        {plan.workout.fastPace && <p>{copy.fastPace.replace(" (tùy chọn)", "")} · {runPaceText(plan.workout.fastPace)}</p>}
        {plan.workout.recoveryPace && <p>{copy.recoveryPace.replace(" (tùy chọn)", "")} · {runPaceText(plan.workout.recoveryPace)}</p>}
      </div>}
    </section>
    <OutdoorRouteDetails route={plan.route} />
    {logistics.length > 0 && <section className="grid gap-1 border-t border-slate-200 pt-3 text-sm">
      <h2 className="font-bold">{outdoorRouteVi.logistics}</h2>
      {logistics.map(({ label, value }) => <p key={label}>{label} · {value}</p>)}
    </section>}
  </div>;
}
