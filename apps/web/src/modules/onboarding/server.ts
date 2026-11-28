import "server-only";
import {cache} from "react";
import {aaEnabled} from "@/config/aa";
import {v6Capabilities} from "@/config/v6";
import {createAuthClient} from "@/modules/auth/server";
import {onboardingPath, shouldStartOnboarding, type OnboardingState} from "./contract";

type Client = NonNullable<Awaited<ReturnType<typeof createAuthClient>>>;

export async function loadOnboarding(client: Client): Promise<OnboardingState | null> {
  const [capability, aa] = await Promise.all([v6Capabilities(), aaEnabled()]);
  if (!capability.enabled || !aa) return null;
  const {data, error} = await client.rpc("sportmap_v6_my_onboarding");
  return !error && data?.version === 1 ? data as OnboardingState : null;
}

export const readOnboarding = cache(async () => {
  const client = await createAuthClient();
  return client ? loadOnboarding(client) : null;
});

export async function destinationAfterLogin(client: Client, next: string) {
  const state = await loadOnboarding(client).catch(() => null);
  return shouldStartOnboarding(state, next) ? onboardingPath(next) : next;
}
