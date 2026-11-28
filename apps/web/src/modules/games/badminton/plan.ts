import { z } from "zod";

import { courtLabels, courtModes, courtsFromForm } from "../court-plan.ts";
export const badmintonEvents = ["open", "women", "men", "mixed"] as const;
export const badmintonScores = ["casual", "bwf-3x21-v1", "bwf-3x15-v2"] as const;
export const badmintonShuttles = ["unspecified", "feather", "plastic"] as const;
export const badmintonProvider = ["unspecified", "host", "bring"] as const;
export const badmintonShuttleFee = ["unknown", "included", "separate"] as const;
export const badmintonPlan = z.strictObject({
  version: z.literal(1),
  courts: courtLabels,
  mode: z.enum(courtModes),
  event: z.enum(badmintonEvents),
  score: z.enum(badmintonScores),
  partialAttendance: z.boolean(),
  hostGuides: z.boolean(),
  loanRackets: z.boolean(),
  shuttle: z.enum(badmintonShuttles),
  shuttleProvider: z.enum(badmintonProvider),
  shuttleFee: z.enum(badmintonShuttleFee),
}).superRefine((plan, issues) => {
  if (plan.mode === "singles" && plan.event !== "open") issues.addIssue({ code: "custom", path: ["event"], message: "invalid" });
});

export type BadmintonPlan = z.infer<typeof badmintonPlan>;
export const editableBadmintonPlan = z.object({
  plan: badmintonPlan,
  format: z.enum(["singles", "doubles"]),
  revision: z.number().int().nonnegative(),
  simultaneous: z.number().int().positive(),
  participantLimit: z.number().int().positive(),
});
export type EditableBadmintonPlan = z.infer<typeof editableBadmintonPlan>;

export const usesBadmintonPlan = (sportId: string) => sportId === "badminton";

export function defaultBadmintonPlan(format: string): BadmintonPlan {
  return {
    version: 1, courts: [""], mode: format === "singles" ? "singles" : "rotation", event: "open", score: "casual",
    partialAttendance: false, hostGuides: false, loanRackets: false, shuttle: "unspecified", shuttleProvider: "unspecified", shuttleFee: "unknown",
  };
}

export function badmintonFromForm(form: FormData, format: string | undefined) {
  const courts = courtsFromForm(form,"badminton");
  const parsed = badmintonPlan.safeParse({
    version: 1, courts, mode: format === "singles" ? "singles" : form.get("badminton_mode"),
    event: format === "singles" ? "open" : form.get("badminton_event"),
    score: form.get("badminton_score"), shuttle: form.get("badminton_shuttle"),
    shuttleProvider: form.get("badminton_provider"), shuttleFee: form.get("badminton_shuttle_fee"),
    partialAttendance: form.get("badminton_partial") === "on", hostGuides: form.get("badminton_guide") === "on",
    loanRackets: form.get("badminton_loan") === "on",
  });
  return parsed.success && (format === "singles" || format === "doubles") && (format === "singles") === (parsed.data.mode === "singles")
    ? parsed.data : null;
}
