import { z } from "zod";
import { courtLabels, courtsFromForm } from "../court-plan.ts";
import type { SessionCapacity } from "../session-capacity.ts";
import { sportDomain, type SportAssessment } from "../sport-domain.ts";

export const billiardsPrograms = ["duel", "rotation", "practice", "social"] as const;
export const billiardsCues = ["unknown", "bring", "venue-loan", "host-loan"] as const;
export const billiardsCostBases = ["unknown", "table-hour", "split-table", "host-table"] as const;
export const billiardsBreaks = ["alternate", "winner", "at-table"] as const;
export const handicapReceivers = ["host", "opponent"] as const;

const common = {
  version: z.literal(1), program: z.enum(billiardsPrograms), tables: courtLabels,
  cue: z.enum(billiardsCues), costBasis: z.enum(billiardsCostBases), guide: z.boolean(),
  tableNote: z.string().trim().max(240),
};
const receiver = z.enum(handicapReceivers);
export const poolHandicap = z.strictObject({ unit: z.literal("racks"), receiver, amount: z.number().int().min(1).max(19) });
export const caromHandicap = z.strictObject({ unit: z.literal("points"), receiver, amount: z.number().int().min(1).max(199) });
export const billiardsHandicap = z.discriminatedUnion("unit", [poolHandicap, caromHandicap]);
export type BilliardsHandicap = z.infer<typeof billiardsHandicap>;

export const billiardsPlan = z.discriminatedUnion("discipline", [
  z.strictObject({ ...common, discipline: z.literal("pool"), target: z.number().int().min(1).max(20).nullable(),
    breaks: z.enum(billiardsBreaks).nullable(), handicap: poolHandicap.nullable() }),
  z.strictObject({ ...common, discipline: z.literal("carom"), target: z.number().int().min(1).max(200).nullable(),
    innings: z.number().int().min(1).max(200).nullable(), handicap: caromHandicap.nullable() }),
]).refine(plan =>
  (plan.program !== "duel" || plan.tables.length === 1)
  && (!plan.handicap || (plan.program === "duel" && plan.target !== null && plan.handicap.amount < plan.target))
  && (!plan.guide || plan.program === "practice"));
export type BilliardsPlan = z.infer<typeof billiardsPlan>;
export type BilliardsProgram = BilliardsPlan["program"];
export type BilliardsDiscipline = BilliardsPlan["discipline"];
export const editableBilliardsPlan = z.object({
  revision: z.number().int().nonnegative(), plan: billiardsPlan, duration: z.number().int().min(15).max(720).nullable(),
  format: z.string(), playing: z.number().int().positive(), maximum: z.number().int().positive(),
});
export type EditableBilliardsPlan = z.infer<typeof editableBilliardsPlan>;

export function billiardsProgram(preset: string | undefined): BilliardsProgram {
  switch (preset) {
    case "pool-duel":
    case "carom-duel": return "duel";
    case "rotation": return "rotation";
    case "practice": return "practice";
    default: return "social";
  }
}

export function billiardsDiscipline(format: string): BilliardsDiscipline {
  return sportDomain("billiards")?.disciplines.find(item => item.formats.some(option => option.id === format))?.id === "carom"
    ? "carom" : "pool";
}

export function billiardsCapacityMatches(plan: BilliardsPlan, capacity: SessionCapacity, slots: number, guests: number) {
  if (plan.program === "duel") {
    return capacity.hostPlays && capacity.participantLimit === 2 && capacity.simultaneous === 2 && slots === 1 && guests === 0;
  }
  return capacity.simultaneous <= plan.tables.length * 2;
}

export function billiardsAssessmentMatches(plan: BilliardsPlan, assessment: SportAssessment | null) {
  return assessment?.disciplineId === plan.discipline
    && (assessment.metrics.caromAverage === undefined || assessment.context.averageContext !== undefined);
}

function optionalInteger(entry: FormDataEntryValue | null) {
  if (entry === "" || entry === null) return null;
  return typeof entry === "string" && /^\d{1,3}$/.test(entry) ? Number(entry) : NaN;
}

export function billiardsFromForm(form: FormData, discipline: string) {
  const enabled = form.get("billiards_handicap") === "on";
  const raw = {
    version: 1, discipline, program: form.get("billiards_program"), tables: courtsFromForm(form, "billiards"),
    target: optionalInteger(form.get("billiards_target")), cue: form.get("billiards_cue"), costBasis: form.get("billiards_cost_basis"),
    guide: form.get("billiards_guide") === "on", tableNote: form.get("billiards_table_note"),
    handicap: enabled ? {
      unit: discipline === "pool" ? "racks" : "points", receiver: form.get("billiards_receiver"),
      amount: optionalInteger(form.get("billiards_amount")),
    } : null,
    ...(discipline === "pool" ? { breaks: form.get("billiards_breaks") || null } : {
      innings: optionalInteger(form.get("billiards_innings")),
    }),
  };
  return billiardsPlan.safeParse(raw);
}
