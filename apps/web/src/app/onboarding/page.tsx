import {notFound, redirect} from "next/navigation";
import {v6Capabilities} from "@/config/v6";
import {readSessionBoundary} from "@/modules/auth/server";
import {requireUser} from "@/modules/auth/guard";
import {playerCatalog} from "@/modules/players/service";
import {PageContainer} from "@/modules/ui/page";
import {onboardingDestination, onboardingPath, profileEditorAfterOnboarding} from "@/modules/onboarding/contract";
import {loadOnboarding} from "@/modules/onboarding/server";
import {OnboardingForm} from "@/modules/onboarding/onboarding-form";

export const metadata = {robots:{index:false,follow:false}};

export default async function OnboardingPage({searchParams}: {searchParams: Promise<{next?: string}>}) {
  const [capability, query] = await Promise.all([v6Capabilities(), searchParams]);
  if (!capability.enabled) notFound();
  const destination = onboardingDestination(query.next ?? "/");
  const [{client}, catalog, boundary] = await Promise.all([
    requireUser(onboardingPath(destination)), playerCatalog(), readSessionBoundary(),
  ]);
  const state = await loadOnboarding(client);
  if (!state) notFound();
  if (state.hasProfile) redirect(state.status === "ready" ? destination : profileEditorAfterOnboarding(destination));
  return <PageContainer className="v6-onboarding">
    <OnboardingForm key={boundary} initial={state} catalog={catalog} destination={destination} boundary={boundary ?? null}/>
  </PageContainer>;
}
