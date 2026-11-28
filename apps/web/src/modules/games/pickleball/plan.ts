import { z } from "zod";
import { courtLabels, courtModes, courtsFromForm } from "../court-plan.ts";

export const pickleballCover = ["unknown", "indoor", "covered", "outdoor"] as const;
export const pickleballProgram = ["social", "dink", "drop", "serve", "match"] as const;
export const pickleballEquipment = ["bring", "borrow", "see-venue"] as const;
export const pickleballScoring = ["host-rule-v1", "11-win-two-v1", "15-win-two-v1"] as const;
export const pickleballRatingTypes = ["singles", "gender-doubles", "mixed-doubles"] as const;
export const duprRating = z.number().int().min(2000).max(8000);
export const pickleballDoublesRatings = ["gender-doubles","mixed-doubles"] as const;

const manualRule = z.strictObject({
  mode: z.literal("host-review"), minimum: duprRating, maximum: duprRating,
  teamMeasure: z.enum(["sum","average"]),
  teamMaximum: z.number().int().min(2000).max(16000),
});

export const pickleballTeamRule = manualRule.refine(rule => rule.minimum <= rule.maximum
  && rule.teamMaximum >= rule.minimum * (rule.teamMeasure === "sum" ? 2 : 1)
  && rule.teamMaximum <= rule.maximum * (rule.teamMeasure === "sum" ? 2 : 1));
export type PickleballTeamRule = z.infer<typeof pickleballTeamRule>;

export const pickleballPlan = z.strictObject({
  version: z.literal(1), mode: z.enum(courtModes), courts: courtLabels,
  cover: z.enum(pickleballCover), program: z.enum(pickleballProgram), equipment: z.enum(pickleballEquipment),
  scoring: z.enum(pickleballScoring), changeEnds: z.enum(["after-game","mid-game","host-rule"]),
  partial: z.boolean(), acceptsNr: z.boolean(), ratingType: z.enum(pickleballRatingTypes), teamRule: pickleballTeamRule.nullable(),
}).refine(plan => (!plan.teamRule || plan.mode === "fixed") && (plan.mode === "singles") === (plan.ratingType === "singles"));
export type PickleballPlan = z.infer<typeof pickleballPlan>;

export const usesPickleballPlan = (sportId: string) => sportId === "pickleball";
export const formatDupr = (value: number) => (value / 1000).toLocaleString("vi-VN", { maximumFractionDigits: 3 });

export function pickleballAllowsGuests(plan: PickleballPlan | null | undefined) {
  return !plan || (plan.acceptsNr && !plan.teamRule);
}

export function parseDuprMilli(value: FormDataEntryValue | null) {
  if (typeof value !== "string" || !/^\d{1,2}(?:[.,]\d{1,3})?$/.test(value.trim())) return NaN;
  return Math.round(Number(value.trim().replace(",", "."))*1000);
}

export function defaultPickleballPlan(format: string): PickleballPlan {
  return {
    version: 1, courts: [""], mode: format === "singles" ? "singles" : "rotation", cover: "unknown",
    program: "social", equipment: "bring", scoring: "host-rule-v1", changeEnds: "host-rule", partial: false, acceptsNr: true, ratingType: format === "singles" ? "singles" : "gender-doubles", teamRule: null,
  };
}

export function pickleballFromForm(form: FormData, format: string | undefined) {
  const teamRule = form.get("pickleball_team_rule") === "on" ? {
    mode: "host-review",
    minimum: parseDuprMilli(form.get("pickleball_individual_min")), maximum: parseDuprMilli(form.get("pickleball_individual_max")),
    teamMeasure: form.get("pickleball_team_measure"), teamMaximum: parseDuprMilli(form.get("pickleball_team_max")),
  } : null;
  const parsed = pickleballPlan.safeParse({
    version:1, courts:courtsFromForm(form,"pickleball"), mode:format === "singles" ? "singles" : form.get("pickleball_mode"),
    cover:form.get("pickleball_cover"), program:form.get("pickleball_program"), equipment:form.get("pickleball_equipment"),
    scoring:form.get("pickleball_scoring"), changeEnds:form.get("pickleball_change_ends"),
    partial:form.get("pickleball_partial") === "on", acceptsNr:form.get("pickleball_nr") === "on",
    ratingType:format === "singles" ? "singles" : form.get("pickleball_rating_type"), teamRule,
  });
  return parsed.success && (format === "singles" || format === "doubles") && (format === "singles") === (parsed.data.mode === "singles")
    ? parsed.data : null;
}
