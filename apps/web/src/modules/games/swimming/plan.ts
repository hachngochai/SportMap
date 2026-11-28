import { z } from "zod";
import { outdoorText, publicTextFromForm, wholeNumberFromForm } from "../outdoor-route.ts";
import { emptyAssessment, parsePace } from "../sport-domain.ts";

export const poolPrograms = ["buddy", "technique", "lane"] as const;
export const poolStrokes = ["freestyle", "breaststroke", "backstroke", "butterfly", "mixed"] as const;
export const poolStroke = z.enum(poolStrokes);
export const poolEnvironments = ["indoor", "outdoor", "unknown"] as const;
export const poolTickets = ["unknown", "buy-at-pool", "included"] as const;
export const poolAccessKinds = ["unknown", "public-shared", "host-reserved"] as const;
const meters = z.number().int().min(25).max(50_000);
const minutes = z.number().int().min(10).max(300);
const secondsPer100m = z.number().int().min(30).max(1800);
const pace = z.strictObject({ fast: secondsPer100m, slow: secondsPer100m }).refine(value => value.fast <= value.slow);
const laneGroup = z.strictObject({
  id: z.uuidv4(), label: outdoorText(48, 2), pace: pace.nullable(), quota: z.number().int().min(1).max(40).nullable(),
});

const poolAccess = z.discriminatedUnion("kind", [
  z.strictObject({ kind: z.literal("unknown") }),
  z.strictObject({ kind: z.literal("public-shared") }),
  z.strictObject({ kind: z.literal("host-reserved"), lanes: z.array(outdoorText(48, 1)).min(1).max(8)
    .refine(lanes => new Set(lanes.map(lane => lane.toLowerCase())).size === lanes.length) }),
]);
const target = z.discriminatedUnion("kind", [
  z.strictObject({ kind: z.literal("duration"), minutes }),
  z.strictObject({ kind: z.literal("distance"), meters }),
]);
const monthlyFee = z.discriminatedUnion("kind", [
  z.strictObject({ kind: z.literal("none") }),
  z.strictObject({ kind: z.literal("amount"), minor: z.number().int().min(1).max(5_000_000) }),
]);

export const swimmingPoolPlan = z.strictObject({
  version: z.literal(1), mode: z.literal("pool"), program: z.enum(poolPrograms),
  length: z.number().int().min(8).max(150).nullable(),
  environment: z.enum(poolEnvironments), poolHours: outdoorText(160), access: poolAccess,
  target, pace: pace.nullable(), minimumContinuousMeters: meters.nullable(),
  sets: outdoorText(350), rest: outdoorText(160), ticket: z.enum(poolTickets), monthlyFee: monthlyFee.nullable(),
  groups: z.array(laneGroup).max(8).refine(items =>
    new Set(items.map(item => item.id.toLowerCase())).size === items.length
    && new Set(items.map(item => item.label.toLowerCase())).size === items.length),
}).refine(plan => (plan.program === "lane" ? plan.groups.length >= 1 && plan.pace === null : plan.groups.length === 0)
   && (plan.program === "buddy" || plan.sets.length >= 4));

export type SwimmingPoolPlan = z.infer<typeof swimmingPoolPlan>;
export type PoolProgram = typeof poolPrograms[number];
export type PoolStroke = typeof poolStrokes[number];
export type SwimLaneGroup = z.infer<typeof laneGroup>;
export const editableSwimmingPoolPlan = z.object({
  revision: z.number().int().nonnegative(), plan: swimmingPoolPlan, format: poolStroke,
});
export type EditableSwimmingPoolPlan = z.infer<typeof editableSwimmingPoolPlan>;

export function swimmingAssessment(plan: SwimmingPoolPlan, format: PoolStroke) {
  return {
    ...emptyAssessment("swimming"), formatId: format, purpose: plan.program === "buddy" ? "social" as const : "practice" as const,
    context: { environment: "pool" },
  };
}

function paceFromForm(form: FormData, prefix: string) {
  const fast = publicTextFromForm(form, prefix + "_fast");
  const slow = publicTextFromForm(form, prefix + "_slow");
  return fast || slow ? { fast: parsePace(fast), slow: parsePace(slow) } : null;
}

export function swimmingPoolFromForm(form: FormData) {
  const program = form.get("pool_program");
  const length = form.get("pool_length_kind");
  const access = form.get("pool_access");
  const goal = form.get("pool_target");
  const passFee = form.get("pool_pass_fee");
  const passAmount = publicTextFromForm(form, "pool_pass_amount");
  const groups = form.getAll("pool_group");
  return swimmingPoolPlan.safeParse({
    version: 1, mode: "pool", program,
    length: length === "unknown" ? null : length === "other" ? wholeNumberFromForm(form, "pool_length") ?? NaN
      : length === "25" || length === "50" ? Number(length) : NaN,
    environment: form.get("pool_environment"),
    poolHours: publicTextFromForm(form, "pool_hours"),
    access: access === "host-reserved" && form.get("pool_reservation_confirmed") === "on" ? { kind: access,
      lanes: publicTextFromForm(form, "pool_reserved_lanes").split(",").map(lane => lane.trim()) } : { kind: access },
    target: goal === "distance" ? { kind: goal, meters: wholeNumberFromForm(form, "pool_meters") }
      : { kind: goal, minutes: wholeNumberFromForm(form, "pool_minutes") },
    pace: program === "lane" ? null : paceFromForm(form, "pool_pace"),
    minimumContinuousMeters: wholeNumberFromForm(form, "pool_minimum"),
    sets: publicTextFromForm(form, "pool_sets"), rest: publicTextFromForm(form, "pool_rest"), ticket: form.get("pool_ticket"),
    monthlyFee: passFee === "unknown" ? null : passFee === "amount"
      ? { kind: passFee, minor: /^\d{1,7}$/.test(passAmount) ? Number(passAmount) : NaN }
      : { kind: passFee },
    groups: groups.map(id => {
      const prefix = "pool_" + id;
      return { id, label: publicTextFromForm(form, prefix + "_label"), pace: paceFromForm(form, prefix),
        quota: wholeNumberFromForm(form, prefix + "_quota") };
    }),
  });
}

export function matchesSwimmingMetrics(plan: SwimmingPoolPlan, wanted: Record<string, number>) {
  if (wanted.distanceM !== undefined && (plan.target.kind !== "distance" || plan.target.meters > wanted.distanceM)) return false;
  if (wanted.swimPaceMin === undefined && wanted.swimPaceMax === undefined) return true;
  const choices = plan.program === "lane" ? plan.groups.map(group => group.pace) : [plan.pace];
  return choices.some(pace => pace !== null
    && (wanted.swimPaceMin === undefined || pace.slow >= wanted.swimPaceMin)
    && (wanted.swimPaceMax === undefined || pace.fast <= wanted.swimPaceMax));
}
