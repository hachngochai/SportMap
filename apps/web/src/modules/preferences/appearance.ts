import {themes, type Theme} from "./theme.ts";

export const palettes = ["emerald", "forest", "ocean", "ivory", "mint"] as const;
export const motionChoices = ["system", "reduced", "off"] as const;
export const goals = ["social", "practice", "group", "beginner-friendly"] as const;
export type Appearance = {
  palette: typeof palettes[number];
  theme: Theme;
  motion: typeof motionChoices[number];
  mascotHidden: boolean;
};

export type Preferences = Appearance & {
  appearanceRevision: number;
  personalize: boolean;
  lessSports: string[];
  goal: typeof goals[number] | null;
  revision: number;
};

export const appearanceCookie = "sportmap-appearance";
export const defaultAppearance: Appearance = {palette:"emerald", theme:"light", motion:"system", mascotHidden:false};

export function parseAppearance(value: unknown): Appearance | null {
  if (!value || typeof value !== "object") return null;
  const {palette, theme, motion, mascotHidden} = value as Appearance;
  return palettes.includes(palette) && themes.includes(theme) && motionChoices.includes(motion) && typeof mascotHidden === "boolean"
    ? {palette, theme, motion, mascotHidden}
    : null;
}

export function readAppearanceCookie(value: string | undefined) {
  if (!value || value.length > 64) return null;
  const [palette, theme, motion, hidden, ...extra] = value.split(".");
  return extra.length || !["0","1"].includes(hidden)
    ? null
    : parseAppearance({palette,theme,motion,mascotHidden:hidden === "1"});
}
