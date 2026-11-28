"use server";

import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { isTheme, themeCookie } from "./theme";
import {appearanceCookie, parseAppearance} from "./appearance";
import {v6Capabilities} from "@/config/v6";
import {allowsAuthMutation, createAuthClient, getSessionUser, readSessionBoundary} from "@/modules/auth/server";

export async function saveTheme(form: FormData) {
  const theme = form.get("theme");
  if (!isTheme(theme)) return;

  const origin = (await headers()).get("origin");
  (await cookies()).set(themeCookie, theme, {
    httpOnly: true,
    secure: origin?.startsWith("https://") ?? false,
    sameSite: "lax",
    path: "/",
    maxAge: 60 * 60 * 24 * 365,
  });
  redirect("/settings?saved=1");
}

export async function saveAppearance(value: unknown, expected: number, boundary: string | null) {
  const appearance = parseAppearance(value);
  if (!appearance || !Number.isSafeInteger(expected) || expected < 0) return "invalid" as const;
  if (!await allowsAuthMutation() || !(await v6Capabilities()).enabled ||
    (await readSessionBoundary() ?? null) !== boundary) return "session" as const;
  const user = await getSessionUser();
  if (user) {
    const result = await (await createAuthClient())?.rpc("sportmap_v6_save_appearance", {
      palette_value: appearance.palette, scheme_value: appearance.theme, motion_value: appearance.motion,
      hidden_value: appearance.mascotHidden, expected,
    });
    if (result?.data === "saved") return "saved" as const;
    if (result?.data === "conflict") return "conflict" as const;
    return "network" as const;
  }
  const origin = (await headers()).get("origin");
  (await cookies()).set(appearanceCookie, [appearance.palette, appearance.theme, appearance.motion,
    appearance.mascotHidden ? "1" : "0"].join("."), {
      httpOnly: true, secure: origin?.startsWith("https://") === true, sameSite: "lax", path: "/", maxAge: 365 * 86400,
  });
  return "saved" as const;
}
