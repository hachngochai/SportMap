import { notFound } from "next/navigation";
import { sessionLocationsEnabled } from "@/config/session-locations";
import { createAuthClient, getSessionUser } from "@/modules/auth/server";
import { loadPublicGame } from "@/modules/games/public-game";
import { GuestSeatClaim } from "@/modules/games/guest-seat-claim";
import { PageContainer, PageHeader } from "@/modules/ui/page";
import { PageBackButton } from "@/app/page-back-button";
import { guestSeatVi as copy } from "@/i18n/guest-seats-vi";
import { activityGroupOptions, activityGroupStatus } from "@/modules/games/activity-groups";
import { cyclingEntryOptions } from "@/modules/games/cycling/entry";

export default async function GameGuestPage({ params }: { params: Promise<{ gameId: string }> }) {
  const { gameId } = await params;
  if (!/^[a-zA-Z0-9-]{1,80}$/.test(gameId)) notFound();
  const [game, user, enabled] = await Promise.all([loadPublicGame(gameId), getSessionUser(), sessionLocationsEnabled()]);
  if (!game || !enabled) notFound();
  const cycling = game.brief.cycling;
  const client = user && activityGroupOptions(game.brief) ? await createAuthClient() : null;
  const groups = client ? await client.rpc("sportmap_activity_group_status", { target_game: gameId }) : null;
  if (groups?.error) throw new Error("Unable to load guest activity groups.");
  const current = groups?.data ? activityGroupStatus.parse(groups.data) : null;
  const availableGroups = current ? activityGroupOptions(game.brief, current.groups) : null;

  return <PageContainer>
    <PageBackButton href={"/games/" + gameId} label={copy.viewGame} />
    <PageHeader title={copy.claimTitle} description={game.title} />
    <GuestSeatClaim key={gameId + ":" + (user ? "signed-in" : "guest")} gameId={gameId} signedIn={!!user}
      groups={availableGroups ?? undefined} currentGroup={current?.selected} rideEntry={cycling && cyclingEntryOptions(cycling)}
      poolMinimum={game.brief.swimming?.minimumContinuousMeters ?? undefined} />
  </PageContainer>;
}
