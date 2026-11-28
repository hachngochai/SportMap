import { z } from "zod";
import { courtLabels, courtsFromForm, simultaneousCourtLimit } from "../court-plan.ts";

export const basketballPrograms = ["pickup", "recruit", "skills"] as const;
export const basketballCourts = ["half", "full"] as const;
export const basketballAccess = ["public-shared", "host-arranged", "unknown"] as const;
export const basketballEnvironment = ["outdoor", "indoor", "covered", "unknown"] as const;
export const basketballLights = ["unknown", "available", "unavailable"] as const;
export const basketballIntensity = ["light", "steady", "intense"] as const;
export const basketballRoles = ["guard", "forward", "center"] as const;
export const basketballBallProviders = ["host", "bring", "venue", "unknown"] as const;
export const basketballBallSizes = ["5", "6", "7", "any"] as const;
export const basketballRotation = ["even", "winner-stays"] as const;
export const basketballFormats = ["3v3", "5v5"] as const;

const condition = z.discriminatedUnion("kind", [
  z.strictObject({ kind: z.literal("host"), value: z.null() }),
  z.strictObject({ kind: z.literal("minutes"), value: z.number().int().min(1).max(120) }),
  z.strictObject({ kind: z.literal("points"), value: z.number().int().min(1).max(100) }),
]);
export const basketballMatchRules = z.strictObject({
  court: z.enum(basketballCourts),
  access: z.enum(basketballAccess),
  round: condition,
});
export type BasketballMatchRules = z.infer<typeof basketballMatchRules>;

export function basketballRoundFromForm(form: FormData) {
  const kind = form.get("basketball_end");
  return {kind,value:kind==="host" ? null : Number(form.get("basketball_end_value"))};
}

export const basketballPlan = z.strictObject({
  version: z.literal(1),
  program: z.enum(basketballPrograms),
  court: z.enum(basketballCourts),
  courts: courtLabels,
  hoops: z.number().int().min(1).max(32),
  access: z.enum(basketballAccess),
  environment: z.enum(basketballEnvironment),
  lights: z.enum(basketballLights),
  intensity: z.enum(basketballIntensity),
  newcomers: z.boolean(),
  ballProvider: z.enum(basketballBallProviders),
  ballSize: z.enum(basketballBallSizes),
  preferences: z.array(z.enum(basketballRoles)).max(3).refine(values => values.length === new Set(values).size),
  rotation: z.enum(basketballRotation).nullable(),
  round: condition.nullable(),
}).refine(plan => plan.hoops >= plan.courts.length * (plan.court === "full" ? 2 : 1)
  && (plan.program === "skills" ? plan.round === null && plan.rotation === null : plan.round !== null && plan.rotation !== null));

export type BasketballPlan = z.infer<typeof basketballPlan>;
export const usesBasketballPlan = (sportId: string) => sportId === "basketball";

export function basketballCapacityMatches(plan: BasketballPlan, format: string, simultaneous: number) {
  if (!basketballFormats.some(value => value === format)) return false;
  if (plan.program === "skills") return true;
  return (format !== "5v5" || plan.court === "full")
    && simultaneous <= simultaneousCourtLimit(plan.courts.length, format);
}

export function basketballFromForm(form: FormData, format: string): BasketballPlan | null {
  const program = form.get("basketball_program");
  const parsed = basketballPlan.safeParse({
    version: 1, program, court: form.get("basketball_court_kind"), courts: courtsFromForm(form,"basketball"),
    hoops: Number(form.get("basketball_hoops")), access: form.get("basketball_access"),
    environment: form.get("basketball_environment"), lights: form.get("basketball_lights"),
    intensity: form.get("basketball_intensity"), newcomers: form.get("basketball_newcomers")==="on",
    ballProvider: form.get("basketball_ball"), ballSize: form.get("basketball_size"), preferences: form.getAll("basketball_preference"),
    rotation: program==="skills" ? null : form.get("basketball_rotation"),
    round: program==="skills" ? null : basketballRoundFromForm(form),
  });
  if (!parsed.success || !basketballFormats.some(value => value===format)
    || format==="5v5" && program!=="skills" && parsed.data.court!=="full") return null;
  return parsed.data;
}
