import { z } from "zod";

export const courtModes = ["singles", "fixed", "rotation"] as const;

export const courtLabels = z.array(z.string().trim().max(24)).min(1).max(16).refine(courts => {
  const labels = courts.filter(Boolean).map(label => label.toLowerCase());
  return labels.length === new Set(labels).size;
});

export function courtsFromForm(form: FormData, sport: string) {
  const count = form.get(sport + "_court_count");
  const courts = form.getAll(sport + "_court");
  if (typeof count !== "string" || !/^\d{1,2}$/.test(count) || Number(count) !== courts.length) return null;
  const parsed = courtLabels.safeParse(courts);
  return parsed.success ? parsed.data : null;
}

export function simultaneousCourtLimit(courts: number, format: string) {
  return courts * 2 * playersPerSide(format);
}

export function playersPerSide(format: string) {
  switch (format) {
    case "singles": return 1;
    case "3v3": return 3;
    case "5v5": return 5;
    default: return 2;
  }
}
