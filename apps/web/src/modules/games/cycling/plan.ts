import { z } from "zod";
import {
  outdoorRoute, outdoorRouteFromForm, outdoorText, publicRouteLink, publicTextFromForm, wholeNumberFromForm,
} from "../outdoor-route.ts";
import { emptyAssessment } from "../sport-domain.ts";

export const ridePrograms = ["social", "road", "gravel", "mtb"] as const;
export const rideFormats = ["road", "gravel", "mtb"] as const;
export const rideFormat = z.enum(rideFormats);
export const rideBikes = ["road", "hybrid", "gravel", "mtb"] as const;
export const rideTerrains = ["flat", "hills", "mixed", "unknown"] as const;
export const rideTechnicalLevels = ["smooth", "uneven", "technical"] as const;
export const rideElectrical = ["allowed", "host-review", "excluded"] as const;
export const rideGear = ["helmet", "lights", "water", "repair-kit"] as const;
export const rideSupport = ["self", "peer-repair", "support-vehicle"] as const;
export const rideSpeedBases = ["rolling", "moving-average"] as const;

const meters = z.number().int().min(1_000).max(1_000_000);
const minutes = z.number().int().min(10).max(1440);
const tenthsKmh = z.number().int().min(50).max(800);
const range = z.strictObject({ low: tenthsKmh, high: tenthsKmh }).refine(value => value.low <= value.high);
const speedGroup = z.strictObject({
  id: z.uuidv4(), label: outdoorText(48, 2), range,
  distanceMeters: meters.nullable(), lead: outdoorText(80), quota: z.number().int().min(1).max(100).nullable(),
});
const speedGroups = z.array(speedGroup).min(2).max(6).refine(items =>
  new Set(items.map(item => item.id.toLowerCase())).size === items.length
  && new Set(items.map(item => item.label.toLowerCase())).size === items.length);
const speedBasis = z.enum(rideSpeedBases);
const speed = z.discriminatedUnion("kind", [
  z.strictObject({ kind: z.literal("range"), basis: speedBasis, range }),
  z.strictObject({ kind: z.literal("groups"), basis: speedBasis, groups: speedGroups }),
]);
const waypoint = z.strictObject({ label: outdoorText(160, 2), afterStartMinutes: z.number().int().min(1).max(1439) });
const rentalSource = z.strictObject({ name: outdoorText(100, 2), link: publicRouteLink, advance: outdoorText(160) });

export const cyclingPlan = z.strictObject({
  version: z.literal(1), program: z.enum(ridePrograms), route: outdoorRoute, distanceMeters: meters, expectedMinutes: minutes,
  speed: speed.nullable(), bikes: z.array(z.enum(rideBikes)).min(1).max(rideBikes.length).refine(items => new Set(items).size === items.length),
  electric: z.enum(rideElectrical), terrain: z.enum(rideTerrains), technical: z.enum(rideTechnicalLevels).nullable(),
  elevation: z.strictObject({ meters: z.number().int().min(0).max(18_000), source: outdoorText(160, 3) }).nullable(),
  rest: outdoorText(180), returnTrip: outdoorText(200), waypoint: waypoint.nullable(),
  gear: z.array(z.enum(rideGear)).max(rideGear.length).refine(items => new Set(items).size === items.length),
  support: z.enum(rideSupport), firstGroupRide: z.boolean(), feeIncludes: outdoorText(180), rental: rentalSource.nullable(),
}).refine(plan => (plan.route.shape === "one-way" ? plan.returnTrip.length >= 3 : plan.returnTrip.length === 0)
  && (!plan.waypoint || plan.waypoint.afterStartMinutes < plan.expectedMinutes));
export type CyclingPlan = z.infer<typeof cyclingPlan>;
export type RideFormat = typeof rideFormats[number];
export type RideProgram = typeof ridePrograms[number];
export type RideSpeedGroup = z.infer<typeof speedGroup>;
export type RideRange = z.infer<typeof range>;
export type RideBike = typeof rideBikes[number];
export const editableCyclingPlan = z.object({ revision: z.number().int().nonnegative(), plan: cyclingPlan, format: rideFormat });
export type EditableCyclingPlan = z.infer<typeof editableCyclingPlan>;

export const rideFormatForProgram = (program: RideProgram): RideFormat => program === "social" ? "road" : program;
export const bikeDefaults = (program: RideProgram): readonly RideBike[] => program === "social" ? rideBikes
  : program === "road" ? ["road"] : program === "gravel" ? ["gravel", "mtb"] : ["mtb"];

export function cyclingMatchesFormat(plan: CyclingPlan, format: RideFormat) {
  return (plan.program === "social" || plan.program === format) && ((plan.technical !== null) === (format !== "road"));
}

export function cyclingAssessment(plan: CyclingPlan, format: RideFormat) {
  return {
    ...emptyAssessment("cycling"), formatId: format, purpose: "social" as const,
    context: { regroup: plan.route.regroup, ...(plan.terrain === "unknown" ? {} : { terrain: plan.terrain }) },
  };
}

function parseDecimal(value: string, maxWholeDigits: number, decimals: number) {
  const strings = /^(\d+)(?:[.,](\d+))?$/.exec(value);
  if (!strings || strings[1].length > maxWholeDigits || (strings[2]?.length ?? 0) > decimals) return NaN;
  return Number(strings[1]) * 10 ** decimals + Number((strings[2] ?? "").padEnd(decimals, "0"));
}

const distanceFromForm = (form: FormData, name: string) => {
  const value = publicTextFromForm(form, name);
  return value ? parseDecimal(value, 4, 3) : null;
};
const rangeFromForm = (form: FormData, prefix: string) => ({
  low: parseDecimal(publicTextFromForm(form, prefix + "_low"), 2, 1),
  high: parseDecimal(publicTextFromForm(form, prefix + "_high"), 2, 1),
});

export function cyclingFromForm(form: FormData) {
  const kind = form.get("ride_speed_kind");
  const basis = form.get("ride_speed_basis");
  const elevation = wholeNumberFromForm(form, "ride_elevation");
  const route = outdoorRouteFromForm(form);
  const speed = kind === "none" ? null : kind === "range" ? { kind, basis, range: rangeFromForm(form, "ride_speed") }
    : { kind, basis, groups: form.getAll("ride_group").map(id => {
      const prefix = "ride_" + id;
      return { id, range: rangeFromForm(form, prefix), label: publicTextFromForm(form, prefix + "_label"),
        distanceMeters: distanceFromForm(form, prefix + "_distance"), lead: publicTextFromForm(form, prefix + "_lead"),
        quota: wholeNumberFromForm(form, prefix + "_quota") };
    }) };
  return cyclingPlan.safeParse({
    version: 1, program: form.get("ride_program"), route, distanceMeters: distanceFromForm(form, "ride_distance"),
    expectedMinutes: wholeNumberFromForm(form, "ride_minutes"), speed, bikes: form.getAll("ride_bike"),
    electric: form.get("ride_electric"), terrain: form.get("ride_terrain"), technical: form.get("ride_technical") || null,
    elevation: elevation === null ? null : { meters: elevation, source: publicTextFromForm(form, "ride_elevation_source") },
    returnTrip: route.shape === "one-way" ? publicTextFromForm(form, "ride_return") : "", rest: publicTextFromForm(form, "ride_rest"),
    waypoint: form.get("ride_has_waypoint") === "on" ? {
      label: publicTextFromForm(form, "ride_waypoint"), afterStartMinutes: wholeNumberFromForm(form, "ride_waypoint_after"),
    } : null,
    gear: form.getAll("ride_gear"), support: form.get("ride_support"), firstGroupRide: form.get("ride_beginner") === "on",
    feeIncludes: publicTextFromForm(form, "ride_fee_includes"),
    rental: form.get("ride_has_rental") === "on" ? {
      name: publicTextFromForm(form, "ride_rental_name"), link: publicTextFromForm(form, "ride_rental_link"),
      advance: publicTextFromForm(form, "ride_rental_advance"),
    } : null,
  });
}

export function matchesCyclingMetrics(plan: CyclingPlan, wanted: Record<string, number>) {
  const speed = plan.speed;
  const options = speed?.kind === "groups" ? speed.groups : [{ range: speed?.range, distanceMeters: plan.distanceMeters }];
  return options.some(({ distanceMeters, range }) =>
    (wanted.distanceKm === undefined || (distanceMeters ?? plan.distanceMeters) <= wanted.distanceKm * 1000)
    && (wanted.speedMin === undefined || !!range && range.high >= wanted.speedMin * 10)
    && (wanted.speedMax === undefined || !!range && range.low <= wanted.speedMax * 10));
}
