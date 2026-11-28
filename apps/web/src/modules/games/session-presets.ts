import definitions from "../../i18n/session-presets-vi.json" with { type: "json" };
import { z } from "zod";
import { emptyAssessment, sportDomain, type SportAssessment } from "./sport-domain.ts";

const linkPreset = <const Destination extends "opponents" | "groups" | "players" | "swimming-guide">(destination: Destination) =>
  z.object({ id: z.string(), label: z.string(), destination: z.literal(destination) });
const presetSchema = z.discriminatedUnion("destination", [
  z.object({
    id: z.string(), label: z.string(), destination: z.literal("game"),
    title: z.string(), formatId: z.string(), purpose: z.enum(["social", "practice", "competition"]),
  }),
  linkPreset("opponents"),
  linkPreset("groups"),
  linkPreset("players"),
  linkPreset("swimming-guide"),
]);

export type SessionPreset = z.infer<typeof presetSchema>;
type GamePreset = Extract<SessionPreset, { destination: "game" }>;
const presets = z.record(z.string(), z.array(presetSchema)).parse(definitions);
export const sessionPresetVersion = 1;

export function sessionPresets(sportId: string, canFindOpponents: boolean, canUseGroups: boolean) {
  return (presets[sportId] ?? []).filter(preset => preset.destination === "game" || preset.destination === "players" || preset.destination === "swimming-guide"
    || (preset.destination === "opponents" ? canFindOpponents : canUseGroups));
}

export function sessionGamePreset(sportId: string, id: FormDataEntryValue | null): GamePreset | undefined {
  return presets[sportId]?.find((preset): preset is GamePreset => preset.destination === "game" && preset.id === id);
}

export function presetAssessment(sportId: string, preset: GamePreset): SportAssessment {
  const assessment = emptyAssessment(sportId, "game");
  const discipline = sportDomain(sportId)?.disciplines.find(item => item.formats.some(format => format.id === preset.formatId));
  return { ...assessment, disciplineId: discipline?.id ?? assessment.disciplineId, formatId: preset.formatId, purpose: preset.purpose };
}
