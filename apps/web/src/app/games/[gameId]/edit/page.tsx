import { PageBackButton } from "@/app/page-back-button";
import Link from "next/link";
import {aaEnabled} from "@/config/aa";
import {sessionLocationsEnabled} from "@/config/session-locations";
import {storedSessionLocationSchema} from "@/modules/games/session-location";
import type {SportAssessment} from "@/modules/games/sport-domain";
import {PageContainer,PageHeader} from "@/modules/ui/page";
import { notFound, redirect } from "next/navigation";
import { participationVi } from "@/i18n/participation-vi";
import { createAuthClient } from "@/modules/auth/server";
import { loadCreationCatalog, loadPublicVenues } from "@/modules/games/creation-service";
import { ScheduleForm } from "@/modules/games/schedule-form";
import { SessionTermsForm } from "@/modules/games/session-terms-form";
import { editableSessionTerms } from "@/modules/games/session-terms";
import { editableBadmintonPlan, usesBadmintonPlan } from "@/modules/games/badminton/plan";
import { EditBadmintonPlan } from "@/modules/games/badminton/plan-form";
import { editableTennisCourts, usesTennisPlan } from "@/modules/games/tennis/plan";
import { EditTennisCourts } from "@/modules/games/tennis/court-form";
import { editableBilliardsPlan } from "@/modules/games/billiards/plan";
import { EditBilliardsPlan } from "@/modules/games/billiards/plan-form";
import { editableRunningPlan } from "@/modules/games/running/plan";
import { EditRunningPlan } from "@/modules/games/running/plan-form";
import { editableCyclingPlan } from "@/modules/games/cycling/plan";
import { EditCyclingPlan } from "@/modules/games/cycling/plan-form";
import { editableSwimmingPoolPlan } from "@/modules/games/swimming/plan";
import { EditSwimmingPoolPlan } from "@/modules/games/swimming/plan-form";
import { outdoorRouteVi } from "@/i18n/outdoor-route-vi";
import { linkedGroupSchedule } from "@/modules/groups/calendar";
import { gameHandoverVi } from "@/i18n/game-handover-vi";

export default async function EditGamePage({ params }: { params: Promise<{ gameId: string }> }) {
  const { gameId } = await params;
  if (!/^[a-zA-Z0-9-]{1,80}$/.test(gameId)) notFound();
  const client = await createAuthClient();
  if (!client) notFound();
  const { data: { user } } = await client.auth.getUser();
  if (!user) redirect(`/login?next=${encodeURIComponent(`/games/${gameId}/edit`)}`);
  const { data: rows, error } = await client.rpc("sportmap_editable_game", { target_game_id: gameId });
  if (error) throw new Error("Editable game lookup failed.");
  const data = rows?.[0] as {
    title: string; venue_id: string; country_code: string; local_start: string; schedule_revision: number; sport_id: string;
  } | undefined;
  if (!data) notFound();
  const [aa, sessionLocations] = await Promise.all([aaEnabled(), sessionLocationsEnabled()]);
  const useSessionLocations = aa && sessionLocations;
  const [domain, place, catalog, venues, sessionTerms, badmintonSettings, tennisSettings, billiardsSettings, runningSettings, cyclingSettings, swimmingSettings, groupSchedule] = await Promise.all([
    aa ? client.rpc("sportmap_my_editable_domain", { target_game_id: gameId }) : null,
    useSessionLocations ? client.rpc("sportmap_session_location", { target_game: gameId }) : null,
    useSessionLocations ? loadCreationCatalog(data.venue_id) : null,
    useSessionLocations ? [] : loadPublicVenues(data.country_code),
    useSessionLocations ? client.rpc("sportmap_session_terms", { target_game: gameId }) : null,
    useSessionLocations && usesBadmintonPlan(data.sport_id)
      ? client.rpc("sportmap_editable_badminton_plan", { target_game: gameId }) : null,
    useSessionLocations && usesTennisPlan(data.sport_id)
      ? client.rpc("sportmap_editable_tennis_courts", { target_game: gameId }) : null,
    useSessionLocations && data.sport_id === "billiards"
      ? client.rpc("sportmap_editable_billiards_plan", { target_game: gameId }) : null,
    useSessionLocations && data.sport_id === "running" ? client.rpc("sportmap_editable_running_plan", { target_game: gameId }) : null,
    useSessionLocations && data.sport_id === "cycling" ? client.rpc("sportmap_editable_cycling_plan", { target_game: gameId }) : null,
    useSessionLocations && data.sport_id === "swimming" ? client.rpc("sportmap_editable_swimming_pool_plan", { target_game: gameId }) : null,
    useSessionLocations ? client.rpc("sportmap_game_group_schedule", { target_game: gameId }) : null,
  ]);
  if (domain?.error || place?.error || sessionTerms?.error || badmintonSettings?.error || tennisSettings?.error || billiardsSettings?.error || runningSettings?.error || cyclingSettings?.error || swimmingSettings?.error || groupSchedule?.error)
    throw new Error("Unable to load game details.");
  if (useSessionLocations && (!catalog || !place?.data)) notFound();
  const locations = catalog && place ? {
    current: storedSessionLocationSchema.parse(place.data),
    catalog,
    requestId: crypto.randomUUID(),
  } : undefined;
  const terms = sessionTerms?.data ? editableSessionTerms.parse(sessionTerms.data) : null;
  const badminton = badmintonSettings?.data ? editableBadmintonPlan.parse(badmintonSettings.data) : null;
  const tennis = tennisSettings?.data ? editableTennisCourts.parse(tennisSettings.data) : null;
  const billiards = billiardsSettings?.data ? editableBilliardsPlan.parse(billiardsSettings.data) : null;
  const running = runningSettings?.data ? editableRunningPlan.parse(runningSettings.data) : null;
  const cycling = cyclingSettings?.data ? editableCyclingPlan.parse(cyclingSettings.data) : null;
  const swimming = swimmingSettings?.data ? editableSwimmingPoolPlan.parse(swimmingSettings.data) : null;
  const outdoors = !!(running || cycling);
  const matchingVenues = venues.filter(venue => venue.sportIds.includes(data.sport_id));
  const copy = participationVi.schedule;
  return (
    <PageContainer>
      <PageBackButton href="/my-games" label={participationVi.slots.myGames} formId="schedule-form" />
      <PageHeader title={copy.heading} action={useSessionLocations
        ? <Link href={"/games/"+gameId+"/handover"} prefetch={false} className="filter-button min-h-11">{gameHandoverVi.heading}</Link> : undefined}/>
      <p className="mt-2 font-semibold">{data.title}</p>
      <p className="mt-2 text-sm text-slate-600">{copy.hint}</p>
      <div className="max-w-3xl"><ScheduleForm gameId={gameId} revision={data.schedule_revision} venueId={data.venue_id} startsAt={data.local_start}
        venues={matchingVenues} locations={locations} aa={aa} sportId={data.sport_id} domain={domain?.data as SportAssessment|null}
        lockFormat={!!billiards} derivedAssessment={outdoors||!!swimming} startLabel={outdoors ? outdoorRouteVi.departure : undefined}
        groupSchedule={groupSchedule?.data ? linkedGroupSchedule.parse(groupSchedule.data) : undefined}/></div>
      {badminton && <EditBadmintonPlan gameId={gameId} current={badminton} requestId={crypto.randomUUID()} />}
      {tennis && <EditTennisCourts gameId={gameId} state={tennis} requestId={crypto.randomUUID()} />}
      {billiards && <EditBilliardsPlan gameId={gameId} state={billiards} requestId={crypto.randomUUID()} />}
      {running && <EditRunningPlan gameId={gameId} state={running} requestId={crypto.randomUUID()} />}
      {cycling && <EditCyclingPlan gameId={gameId} state={cycling} requestId={crypto.randomUUID()} />}
      {swimming && <EditSwimmingPoolPlan gameId={gameId} state={swimming} requestId={crypto.randomUUID()} />}
      {terms && <SessionTermsForm initial={terms.terms} revision={terms.revision} gameId={gameId} requestId={crypto.randomUUID()} />}
    </PageContainer>
  );
}
