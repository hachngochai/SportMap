import { z } from "zod";
import { outdoorRoute, outdoorRouteFromForm, outdoorText, publicTextFromForm, wholeNumberFromForm, distanceMeters } from "../outdoor-route.ts";
import { emptyAssessment, parsePace } from "../sport-domain.ts";

export const runPrograms = ["easy", "long", "interval", "tempo", "trail"] as const;
export const runFormats = ["road", "trail", "track"] as const;
export const runFormat = z.enum(runFormats);
export const runSurfaces = ["paved", "track", "mixed", "trail", "unknown"] as const;
export const isRunningWorkout = (program: string) => program === "interval" || program === "tempo";

const secondsPerKm = z.number().int().min(120).max(1800);
const pace = z.strictObject({ fast: secondsPerKm, slow: secondsPerKm }).refine(value => value.fast <= value.slow);
const meters = z.number().int().min(500).max(200_000);
const distance = z.strictObject({ short: meters, long: meters }).refine(value => value.short <= value.long);
const minutes = z.number().int().min(5).max(720);
const paceGroup = z.strictObject({
  id: z.uuid().regex(/^[a-f0-9]{8}-[a-f0-9]{4}-[1-8][a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/i), label: outdoorText(48, 2),
  pace, distance: distance.nullable(), minutes: minutes.nullable(),
  lead: outdoorText(80), quota: z.number().int().min(1).max(100).nullable(),
});
const groups = z.array(paceGroup).min(2).max(6).refine(items =>
  new Set(items.map(item => item.id.toLowerCase())).size === items.length
  && new Set(items.map(item => item.label.toLowerCase())).size === items.length
  && items.every(item => item.distance || item.minutes !== null));

const goal = z.discriminatedUnion("kind", [
  z.strictObject({ kind: z.literal("distance"), distance, expectedMinutes: minutes.nullable() }),
  z.strictObject({ kind: z.literal("duration"), minutes }),
  z.strictObject({ kind: z.literal("groups"), groups }),
]);
const workout = z.strictObject({
  summary: outdoorText(350, 5),
  fastPace: pace.nullable(), recoveryPace: pace.nullable(),
});
const elevation = z.strictObject({ meters: z.number().int().min(0).max(18_000), source: outdoorText(160, 3) });

export const runningPlan = z.strictObject({
  version: z.literal(1), program: z.enum(runPrograms), goal, route: outdoorRoute, pace: pace.nullable(),
  workout: workout.nullable(), runWalk: z.boolean(), welcome: z.boolean(),
  surface: z.enum(runSurfaces), elevation: elevation.nullable(),
  water: outdoorText(180), parking: outdoorText(160), gear: outdoorText(180),
}).refine(plan =>
  ((plan.workout !== null) === isRunningWorkout(plan.program))
  && (!plan.workout || (plan.pace === null && plan.goal.kind !== "groups"))
  && (plan.goal.kind !== "groups" || plan.pace === null));
export type RunningPlan = z.infer<typeof runningPlan>;
export type RunProgram = RunningPlan["program"];
export type RunFormat = typeof runFormats[number];
export type RunPaceGroup = z.infer<typeof paceGroup>;
export const editableRunningPlan = z.object({ revision: z.number().int().nonnegative(), plan: runningPlan, format: runFormat });
export type EditableRunningPlan = z.infer<typeof editableRunningPlan>;

export const runProgramForPreset = (preset: string | undefined): RunProgram =>
  preset === "long" ? "long" : preset === "workout" ? "interval" : preset === "trail" ? "trail" : "easy";

export function runningAssessment(plan: RunningPlan, format: RunFormat) {
  return {
    ...emptyAssessment("running"), formatId: format,
    purpose: isRunningWorkout(plan.program) ? "practice" as const : "social" as const,
    context: { session: plan.program, regroup: plan.goal.kind === "groups" ? "groups" : plan.route.regroup },
  };
}

export function runningMatchesPreset(plan: RunningPlan, format: RunFormat, preset: string | undefined) {
  return (runProgramForPreset(preset) === plan.program || preset === "workout" && plan.program === "tempo")
    && (plan.program !== "trail" || format === "trail");
}

function paceFields(form: FormData, prefix: string) {
  const fast = publicTextFromForm(form, prefix + "_fast");
  const slow = publicTextFromForm(form, prefix + "_slow");
  return fast || slow ? { fast: parsePace(fast), slow: parsePace(slow) } : null;
}

function distanceFields(form: FormData, prefix: string) {
  const short = publicTextFromForm(form, prefix + "_short");
  const long = publicTextFromForm(form, prefix + "_long");
  return short || long ? { short: distanceMeters(short), long: distanceMeters(long || short) } : null;
}

export function runningFromForm(form: FormData) {
  const program = form.get("running_program");
  const kind = form.get("running_goal");
  const ids = form.getAll("running_group");
  const elevation = wholeNumberFromForm(form, "running_elevation");
  const selectedGoal = kind === "distance" ? {
    kind, distance: distanceFields(form, "running_distance"), expectedMinutes: wholeNumberFromForm(form, "running_expected_minutes"),
  }
    : kind === "duration" ? { kind, minutes: wholeNumberFromForm(form, "running_minutes") }
    : { kind, groups: ids.map(id => {
      const field = "running_" + id;
      return { id, label: publicTextFromForm(form, field + "_label"), pace: paceFields(form, field),
        distance: distanceFields(form, field), minutes: wholeNumberFromForm(form, field + "_minutes"),
        lead: publicTextFromForm(form, field + "_lead"), quota: wholeNumberFromForm(form, field + "_quota") };
    }) };
  return runningPlan.safeParse({
    version: 1, program, goal: selectedGoal, route: outdoorRouteFromForm(form),
    pace: kind === "groups" || typeof program === "string" && isRunningWorkout(program) ? null : paceFields(form, "running_steady"),
    workout: typeof program === "string" && isRunningWorkout(program) ? {
      summary: publicTextFromForm(form, "running_workout"), fastPace: paceFields(form, "running_fast"),
      recoveryPace: paceFields(form, "running_recovery"),
    } : null,
    runWalk: form.get("running_walk") === "on", welcome: form.get("running_welcome") === "on",
    surface: form.get("running_surface"),
    elevation: elevation === null ? null : { meters: elevation, source: publicTextFromForm(form, "running_elevation_source") },
    water: publicTextFromForm(form, "running_water"), parking: publicTextFromForm(form, "running_parking"), gear: publicTextFromForm(form, "running_gear"),
  });
}

export function matchesRunningMetrics(plan: RunningPlan, wanted: Record<string, number>) {
  const needsPace = wanted.paceMin !== undefined || wanted.paceMax !== undefined;
  const options = plan.goal.kind === "groups"
    ? plan.goal.groups : [{ pace: plan.pace, distance: plan.goal.kind === "distance" ? plan.goal.distance : null }];
  return options.some(option =>
    (wanted.distanceKm === undefined || !!option.distance && option.distance.short <= wanted.distanceKm * 1000)
    && (!needsPace || !!option.pace
      && (wanted.paceMin === undefined || option.pace.slow >= wanted.paceMin)
      && (wanted.paceMax === undefined || option.pace.fast <= wanted.paceMax)));
}
