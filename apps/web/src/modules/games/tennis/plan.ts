import { z } from "zod";
import { courtLabels, courtModes, courtsFromForm } from "../court-plan.ts";
import type { SessionCapacity } from "../session-capacity.ts";

export const tennisPrograms = ["rally", "serve", "match"] as const;
export const tennisShelters = ["unknown", "indoor", "covered", "outdoor"] as const;
export const tennisLights = ["unknown", "available", "unavailable"] as const;
export const tennisBallProviders = ["host", "bring", "club", "unspecified"] as const;
export const tennisFeeParts = ["court", "balls", "lighting"] as const;
export const tennisDeuceRules = ["advantage", "no-ad"] as const;
export const tennisFinalSet = ["set", "match-tiebreak"] as const;
const scoring = z.strictObject({
  version: z.literal(1),
  maxSets: z.union([z.literal(1), z.literal(3), z.literal(5)]),
  deuce: z.enum(tennisDeuceRules),
  atSixAll: z.enum(["tiebreak", "continue"]),
  finalSet: z.enum(tennisFinalSet),
}).refine(rule => rule.maxSets !== 1 || rule.finalSet === "set");

const clubDescription = z.strictObject({
  source: z.string().trim().min(2).max(50),
  version: z.string().trim().min(1).max(24),
  label: z.string().trim().min(2).max(80),
});
const feeParts = z.array(z.enum(tennisFeeParts)).max(3)
  .refine(parts => new Set(parts).size === parts.length);

export const tennisPlan = z.strictObject({
  version: z.literal(1),
  mode: z.enum(courtModes),
  courts: courtLabels,
  program: z.enum(tennisPrograms),
  recruitment: z.enum(["open", "fill-fourth"]),
  shelter: z.enum(tennisShelters),
  lights: z.enum(tennisLights),
  balls: z.enum(tennisBallProviders),
  feeParts,
  clubDescription: clubDescription.nullable(),
  scoring: scoring.nullable(),
}).refine(plan => (plan.program === "match") === (plan.scoring !== null)
  && (plan.recruitment !== "fill-fourth" || plan.courts.length === 1 && plan.mode !== "singles"));

export type TennisPlan = z.infer<typeof tennisPlan>;
export const editableTennisCourts = z.object({
  courts: courtLabels,
  duration: z.number().int().min(15).max(720),
  format: z.enum(["singles","doubles"]),
  revision: z.number().int().nonnegative(),
  simultaneous: z.number().int().min(1).max(101),
  participantLimit: z.number().int().min(1).max(101),
  fourth: z.boolean(),
});
export type EditableTennisCourts = z.infer<typeof editableTennisCourts>;
export const usesTennisPlan = (sportId: string) => sportId === "tennis";

export function tennisFromForm(form: FormData, format: string, fillFourth: boolean): TennisPlan | null {
  const program = form.get("tennis_program");
  const parsed = tennisPlan.safeParse({
    version: 1, courts: courtsFromForm(form, "tennis"), mode: format === "singles" ? "singles" : form.get("tennis_mode"),
    program, recruitment: fillFourth ? "fill-fourth" : "open",
    shelter: form.get("tennis_shelter"), lights: form.get("tennis_lights"), balls: form.get("tennis_balls"),
    feeParts: form.getAll("tennis_fee_part"),
    clubDescription: form.get("tennis_club_rating") === "on" ? {
      source: form.get("tennis_club_name"), version: form.get("tennis_club_version"), label: form.get("tennis_club_label"),
    } : null,
    scoring: program === "match" ? {
      version: 1, maxSets: Number(form.get("tennis_sets")), deuce: form.get("tennis_deuce"),
      atSixAll: form.get("tennis_six_all"), finalSet: form.get("tennis_final"),
    } : null,
  });
  return parsed.success && (format === "singles" || format === "doubles")
    && (format === "singles") === (parsed.data.mode === "singles") ? parsed.data : null;
}

export function tennisV5CapacityMatches(plan: TennisPlan, slots: number, capacity: SessionCapacity, offlineGuests: number) {
  return plan.recruitment !== "fill-fourth"
    || slots === 1 && capacity.participantLimit === 4 && capacity.simultaneous === 4
      && offlineGuests + Number(capacity.hostPlays) === 3;
}
