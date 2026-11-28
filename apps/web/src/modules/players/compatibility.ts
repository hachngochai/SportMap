import type { PlayerCard, PlayStyle, PlayTime } from "./types";
import {matchesAssessment,type SportAssessment} from "../games/sport-domain.ts";

export type PlayPreferences = {
  time: PlayTime;
  style: PlayStyle;
  level?: string;
  sport?: string;
  preference?: string;
  assessments?:SportAssessment[];
};

export function billiardsDiscipline(preference?: string) {
  if (preference?.startsWith("pool-")) return "pool";
  if (preference?.startsWith("carom-")) return "carom";
  return null;
}

type CompatibilityReason = "level" | "time" | "style";

export function compatibilityReasons(player: PlayerCard, preferences: PlayPreferences): CompatibilityReason[] | null {
  if (player.anonymous) return null;
  if (preferences.sport === "billiards"&&preferences.assessments===undefined) {
    const discipline = billiardsDiscipline(preferences.preference);
    if (!discipline || billiardsDiscipline(player.preference) !== discipline) return null;
  }
  const sameLevel = preferences.assessments!==undefined?preferences.assessments.some(assessment=>assessment.requirement==="range"&&player.assessments?.some(other=>other.requirement==="range"&&matchesAssessment(other,{assessment,includeUnclassified:false}))):Boolean(preferences.level && player.level === preferences.level);
  const compatibleTime = preferences.assessments!==undefined?player.scheduleMatch==="overlap":preferences.time === player.time || preferences.time === "flexible" || player.time === "flexible";
  const sameStyle = preferences.style === player.style;
  const reasons: CompatibilityReason[] = [];
  if (sameLevel) reasons.push("level");
  if (compatibleTime) reasons.push("time");
  if (sameStyle) reasons.push("style");
  return reasons;
}

export function compatibilityScore(player: PlayerCard, preferences: PlayPreferences): number | null {
  return compatibilityReasons(player, preferences)?.length ?? null;
}

export function rankVisiblePlayers(players: PlayerCard[], preferences: PlayPreferences): PlayerCard[] {
  const scored = players
    .map(player => ({ player, score: compatibilityScore(player, preferences) }));
  const visible = scored
    .filter((entry): entry is { player: PlayerCard; score: number } => entry.score !== null)
    .sort((a, b) => b.score - a.score)
    .map(({ player }) => player);
  let index = 0;
  return scored.map(({ player, score }) => score === null ? player : visible[index++]);
}
