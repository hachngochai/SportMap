import { cyclingV5Vi as copy } from "../../../i18n/cycling-v5-vi.ts";
import { outdoorRouteVi } from "../../../i18n/outdoor-route-vi.ts";
import type { CyclingPlan, RideRange } from "./plan.ts";

const speedNumber = new Intl.NumberFormat("vi-VN", { maximumFractionDigits: 1 });

export function rideRangeText(range: RideRange) {
  const low = speedNumber.format(range.low / 10);
  return (range.high === range.low ? low : low + "–" + speedNumber.format(range.high / 10)) + " km/h";
}

export function cyclingSummary(plan: CyclingPlan) {
  const speed = plan.speed?.kind === "range" ? rideRangeText(plan.speed.range) + " · " + copy.speedBases[plan.speed.basis]
    : plan.speed?.kind === "groups" ? copy.groupSize(plan.speed.groups.length) : "";
  return [copy.programs[plan.program], copy.mileage(plan.distanceMeters), speed,
    outdoorRouteVi.regroups[plan.route.regroup], plan.terrain === "unknown" ? "" : copy.terrains[plan.terrain],
    plan.technical ? copy.technicalLevels[plan.technical] : ""].filter(Boolean).join(" · ");
}
