import { swimmingV5Vi as copy } from "../../../i18n/swimming-v5-vi.ts";
import { formatPace } from "../sport-domain.ts";
import type { PoolStroke, SwimmingPoolPlan } from "./plan.ts";

const wholeMeters = new Intl.NumberFormat("vi-VN");

export function swimPaceText(pace: NonNullable<SwimmingPoolPlan["pace"]>) {
  return [formatPace(pace.fast), pace.fast === pace.slow ? "" : "–" + formatPace(pace.slow), "/100m"].join("");
}

export function swimmingTarget(target: SwimmingPoolPlan["target"]) {
  return target.kind === "duration" ? target.minutes + " phút" : wholeMeters.format(target.meters) + " m";
}

export function swimmingSummary(plan: SwimmingPoolPlan, stroke?: PoolStroke) {
  return [
    plan.length ? copy.lengthValue(plan.length) : copy.programs[plan.program],
    stroke ? copy.strokes[stroke] : "", swimmingTarget(plan.target), plan.pace ? swimPaceText(plan.pace) : "",
  ].filter(Boolean).join(" · ");
}
