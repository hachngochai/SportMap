import { readMascotCompanion } from "./mascot-companion";
import { playMascotSfx } from "./sound-engine";

export type MascotCue =
  | "radar_hop"
  | "cheer_celebrate"
  | "peek_nudge"
  | "somersault"
  | "backflip"
  | "twirl"
  | "smash"
  | "juggle"
  | "dunk"
  | "whistle"
  | "scout"
  | "signature"
  | "wave";

export type MascotCueDetail = MascotCue | { cue: MascotCue; label?: string };

export const mascotCueEvent = "sportmap:pino-cue";
export const mascotAreaEvent = "sportmap:pino-area";

export function cueMascot(cue: MascotCue, label?: string) {
  if (typeof window === "undefined") return;
  playMascotSfx(cue, readMascotCompanion());
  const detail: MascotCueDetail = label ? { cue, label } : cue;
  window.dispatchEvent(new CustomEvent(mascotCueEvent, { detail }));
}

export function sportToMascotCue(sportId?: string | null): MascotCue {
  if (!sportId) return "wave";
  if (sportId === "football") return "juggle";
  if (sportId === "badminton" || sportId === "tennis" || sportId === "pickleball") return "smash";
  if (sportId === "basketball") return "dunk";
  if (sportId === "billiards") return "scout";
  if (sportId === "running" || sportId === "cycling") return "somersault";
  if (sportId === "swimming") return "twirl";
  return "signature";
}

export function cueMascotForSport(sportId?: string | null) {
  cueMascot(sportToMascotCue(sportId));
}
