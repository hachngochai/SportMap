import { runningV5Vi as copy } from "../../../i18n/running-v5-vi.ts";
import { outdoorRouteVi } from "../../../i18n/outdoor-route-vi.ts";
import { formatPace } from "../sport-domain.ts";
import type { RunningPlan } from "./plan.ts";

export const runPaceText = (pace: NonNullable<RunningPlan["pace"]>) =>
  (pace.fast === pace.slow ? formatPace(pace.fast) : formatPace(pace.fast) + "–" + formatPace(pace.slow)) + "/km";

export function runDistanceText(distance: { short: number; long: number }) {
  return distance.short === distance.long ? copy.mileage(distance.short)
    : copy.mileage(distance.short).replace(/ km$/, "") + "–" + copy.mileage(distance.long);
}

export function runSummary(plan: RunningPlan) {
  const goal = plan.goal.kind === "distance" ? runDistanceText(plan.goal.distance)
    : plan.goal.kind === "duration" ? copy.duration(plan.goal.minutes) : plan.goal.groups.length + " nhóm pace";
  return [
    copy.programs[plan.program], goal,
    plan.pace ? runPaceText(plan.pace) : "",
    plan.goal.kind !== "groups" ? outdoorRouteVi.regroups[plan.route.regroup] : "",
  ].filter(Boolean).join(" · ");
}
