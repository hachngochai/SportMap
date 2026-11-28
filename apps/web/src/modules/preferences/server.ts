import "server-only";
import { cookies } from "next/headers";
import {cache} from "react";
import { isTheme, themeCookie } from "./theme";
import {appearanceCookie, defaultAppearance, parseAppearance, readAppearanceCookie, type Preferences} from "./appearance";
import {getSessionUser} from "@/modules/auth/server";
import {readWebShell} from "@/modules/auth/web-shell";
import {v6Capabilities} from "@/config/v6";

export async function readTheme() {
  const value = (await cookies()).get(themeCookie)?.value;
  return isTheme(value) ? value : "light";
}

export const readV6Preferences = cache(async (): Promise<Preferences | null> => {
  if (!(await v6Capabilities()).enabled) return null;
  const value = (await readWebShell())?.preferences;
  if (!value) return null;
  return {
    ...(parseAppearance(value) ?? {
      ...defaultAppearance, theme: await readTheme(), motion: value.motion, mascotHidden: value.mascotHidden,
    }),
    appearanceRevision: value.appearanceRevision,
    revision: value.revision,
    personalize: value.personalize,
    lessSports: value.lessSports,
    goal: value.goal,
  };
});

export const readAppearance = cache(async () => {
  const [capability, theme] = await Promise.all([v6Capabilities(), readTheme()]);
  const defaults = {...defaultAppearance, theme};
  if (!capability.enabled) return {value: defaults, revision: 0};
  if (await getSessionUser()) {
    const prefs = await readV6Preferences();
    return {value: parseAppearance(prefs) ?? defaults, revision: prefs?.appearanceRevision ?? 0};
  }
  const stored = readAppearanceCookie((await cookies()).get(appearanceCookie)?.value);
  return {value: stored ?? defaults, revision: 0};
});
