import {signInDestination} from "../auth/destination.ts";
import type {DiscoveryMode} from "../players/types";

export type OnboardingDraft = {
  name?: string;
  sports?: string[];
  city?: string;
  cell?: string | null;
  mode?: DiscoveryMode;
  goal?: "social" | "practice" | "group" | "beginner-friendly" | null;
};
export type OnboardingState = {
  version: 1;
  status: "not_started" | "in_progress" | "deferred" | "ready";
  step: 1 | 2 | 3;
  revision: number;
  hasProfile: boolean;
  draft: OnboardingDraft;
};
export type OnboardingCommand = "sports" | "area" | "finish" | "defer";
export type OnboardingResult = OnboardingState | {error: string};

export function onboardingDestination(next: unknown) {
  return typeof next === "string" && next.startsWith("/onboarding") ? "/" : signInDestination(next);
}

export function onboardingPath(next: string) {
  return "/onboarding?next=" + encodeURIComponent(onboardingDestination(next));
}

export function shouldStartOnboarding(state: OnboardingState | null, next: string) {
  if (!state || state.hasProfile || state.status === "ready" || state.status === "deferred") return false;
  const [path, search] = next.split("?",2);
  if (/^\/games\/[\w-]+\/join$/.test(path)) {
    const params = new URLSearchParams(search);
    if (params.get("review")==="1" || ["change","reconfirm"].includes(params.get("group")??"")) return false;
  }
  return next === "/" || next === "/my-games" || next === "/account" ||
    /^\/games\/(?:new(?:\?|$)|[\w-]+\/join(?:\?|$))/.test(next) ||
    /^\/players(?:\?|$|\/[\da-f-]{36}$)/i.test(next);
}

export function profileEditorAfterOnboarding(next: string) {
  const destination=onboardingDestination(next);
  if (destination==="/account/edit" || destination.startsWith("/account/edit?")) return destination;
  if (destination.startsWith("/account?")) return signInDestination("/account/edit"+destination.slice("/account".length));
  if (destination==="/account" || /^\/players\/profile(?:\?|$)/.test(destination)) return "/account/edit";
  return "/account/edit?returnTo="+encodeURIComponent(destination);
}
