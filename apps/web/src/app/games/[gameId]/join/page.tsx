import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { vi } from "@/i18n/vi";
import { participationVi } from "@/i18n/participation-vi";
import { createAuthClient, getSessionUser } from "@/modules/auth/server";
import { playerSearchPath } from "@/modules/auth/destination";
import { loadPublicGame } from "@/modules/games/public-game";
import { GameDescription } from "@/modules/games/game-description";
import { badmintonVi } from "@/i18n/badminton-vi";
import { BadmintonParticipation } from "@/modules/games/badminton/details";
import { pickleballV5Vi } from "@/i18n/pickleball-v5-vi";
import { pairVi } from "@/i18n/pair-vi";
import { tennisV5Vi } from "@/i18n/tennis-v5-vi";
import { formatCost } from "@/i18n/session-vi";
import { formatGameTime } from "@/i18n/game-time";
import { pickleballRatingPath } from "@/modules/games/pickleball/ratings";
import { PairForm, type PairContact } from "@/modules/games/pair-form";
import { SlotForm } from "@/modules/games/slot-form";
import { PageBackButton } from "@/app/page-back-button";
import { gameNavigationSource, withNavigationSource } from "@/app/navigation";
import { journeyMarker } from "@/modules/games/pilot-journeys";
import { PilotGameView } from "@/modules/games/pilot-game-view";
import { BilliardsHandicapTerms, BilliardsPreparation } from "@/modules/games/billiards/details";
import { BasketballParticipation } from "@/modules/games/basketball/details";
import { TennisEntrySummary } from "@/modules/games/tennis/details";
import { z } from "zod";
import { activityGroupOptions, activityGroupStatus } from "@/modules/games/activity-groups";
import { activityGroupsVi } from "@/i18n/activity-groups-vi";
import { RunningDetails } from "@/modules/games/running/details";
import { CyclingDetails, CyclingPreparation } from "@/modules/games/cycling/details";
import { cyclingSummary } from "@/modules/games/cycling/summary";
import { cyclingEntry, cyclingEntryOptions } from "@/modules/games/cycling/entry";
import { SwimmingDetails } from "@/modules/games/swimming/details";
import { poolStroke } from "@/modules/games/swimming/plan";

export default async function JoinGamePage({ params, searchParams }: {
  params: Promise<{ gameId: string }>;
  searchParams: Promise<{ from?: string | string[]; journey?: string | string[]; review?: string; group?: string }>;
}) {
  const { gameId } = await params;
  if (!/^[a-zA-Z0-9-]{1,80}$/.test(gameId)) notFound();

  const client = await createAuthClient();
  if (!client) notFound();
  const game = await loadPublicGame(gameId);
  if (!game) notFound();
  const query = await searchParams;
  const source = gameNavigationSource(query.from);
  const marker = journeyMarker(gameId, query.from, query.journey);
  const detailPath = marker === "share" ? `/games/${gameId}?from=share` : withNavigationSource(`/games/${gameId}`, source);
  if ((game.state !== "open" && game.state !== "full") || !game.accepts_requests) redirect(detailPath);
  if (game.sport_id === "swimming" && game.assessment?.context.environment === "open-water") redirect("/swimming/guide#open-water");
  const waitlist = game.state === "full";
  const review = query.review === "1";
  const billiards = game.brief.billiards;
  const handicap = billiards?.handicap;
  const running = game.brief.running;
  const cycling = game.brief.cycling;
  const swimming = game.brief.swimming;
  const tennis = game.brief.tennis;
  const badminton = game.brief.badminton;
  const tennisPair = tennis?.mode === "fixed" && tennis.recruitment !== "fill-fourth";
  const badmintonPair = badminton && badminton.mode !== "singles";
  const groups = !!activityGroupOptions(game.brief);
  const groupOperation = z.enum(["change", "reconfirm"]).safeParse(query.group).data;

  const joinPath = marker === "share" ? `/games/${gameId}/join?from=share` : withNavigationSource(`/games/${gameId}/join`, source);
  const loginReturn = review ? "/games/" + gameId + "/join?review=1"
    : groupOperation ? "/games/" + gameId + "/join?group=" + groupOperation : joinPath;
  if (!await getSessionUser()) redirect(`/login?next=${encodeURIComponent(loginReturn)}`);
  const { data: isHost, error } = await client.rpc("sportmap_is_game_host", { target_game_id: gameId });
  if (error) throw new Error("Game role lookup failed.");
  const [contacts, reconfirmations, groupStatus, priorRide] = await Promise.all([
    isHost || billiards?.program === "duel" || groups || tennis?.recruitment === "fill-fourth" ? null
      : client.rpc("sportmap_pair_contacts", { target_game_id: gameId }),
    review && handicap ? client.rpc("sportmap_my_billiards_reconfirmations") : null,
    (groups || groupOperation === "reconfirm") && !isHost ? client.rpc("sportmap_activity_group_status", { target_game: gameId }) : null,
    cycling && !isHost && groupOperation !== "change" ? client.rpc("sportmap_my_cycling_entry", { target_game: gameId }) : null,
  ]);
  if (reconfirmations?.error) throw new Error("Unable to load billiards reconfirmations.");
  if (groupStatus?.error || priorRide?.error) throw new Error("Unable to load participation choices.");
  if (review && (!handicap || !reconfirmations || !z.array(z.string()).parse(reconfirmations.data).includes(gameId))) redirect(detailPath);
  const groupData = groupStatus?.data ? activityGroupStatus.parse(groupStatus.data) : null;
  if (groupOperation === "change" && (!groupData?.status || !["confirmed", "pending", "offered", "waitlisted"].includes(groupData.status))) redirect(detailPath);
  const reconfirmed = groupOperation === "reconfirm" && groupData?.status === "confirmed";
  if (groupOperation === "reconfirm" && !reconfirmed && groupData?.status !== "needs_reconfirmation") redirect(detailPath);
  const choices = groupData && activityGroupOptions(game.brief, groupData.groups);
  const activityGroup = choices ? { choices, current: groupData?.selected } : undefined;
  const rideEntry = cycling && groupOperation !== "change" ? cyclingEntryOptions(cycling, priorRide?.data ? cyclingEntry.parse(priorRide.data) : undefined) : undefined;
  const action = review || groupOperation === "reconfirm" ? "reconfirm" : groupOperation === "change" ? "move_group" : "request";
  const pairContacts = (contacts?.data ?? []) as PairContact[];
  const time = new Intl.DateTimeFormat("vi-VN", { dateStyle: "medium", timeStyle: "short", timeZone: game.time_zone });
  const pickleball = game.brief.pickleball;

  return (
    <main className="mx-auto max-w-xl px-4 py-6 sm:px-6 sm:py-10">
      <PageBackButton href={detailPath} label={vi.openGame} />
      <h1 className="mt-3 text-3xl font-bold">{game.title}</h1>
      <p className="mt-2 text-slate-600">{game.venue} · <time dateTime={new Date(game.starts_at).toISOString()}>
        {tennis ? formatGameTime(game.starts_at, game.time_zone, "vi", game.brief.duration) : time.format(new Date(game.starts_at))}
      </time></p>
      <p className="mt-1 text-sm">{formatCost(game.brief)}</p>
      {badminton && <BadmintonParticipation plan={badminton} />}
      {pickleball && pickleball.program!=="social" && <p className="mt-2 text-sm font-semibold">{pickleballV5Vi.programs[pickleball.program]}</p>}
      {tennis && <TennisEntrySummary plan={tennis} assessment={game.assessment} />}
      {game.brief.basketball && <BasketballParticipation plan={game.brief.basketball} />}
      {billiards && <BilliardsPreparation plan={billiards} />}
      {cycling && action === "request" && <p className="mt-2 text-sm font-semibold">{cyclingSummary(cycling)}</p>}
      {cycling && <CyclingPreparation plan={cycling} />}
      <GameDescription text={game.description} />
      {isHost ? (
        <p className="mt-5 text-slate-700">{participationVi.slots.organizerHint}</p>
      ) : reconfirmed ? (
        <div className="mt-5">
          <p role="status" className="font-semibold text-emerald-800">{participationVi.slots.messages.confirmed}</p>
          <Link prefetch={false} href={detailPath} className="primary-button mt-3">{vi.openGame}</Link>
        </div>
      ) : (
        <>
          {marker === "share" && <PilotGameView game={gameId} marker={marker} />}
          {!review && <p className="mt-5 text-slate-700">{groupOperation==="change" ? activityGroupsVi.noChangeSeat
            : groupOperation==="reconfirm" ? (groups ? activityGroupsVi.review : activityGroupsVi.reviewChanges) : pickleball?.teamRule ? pickleballV5Vi.pairRequired
            : waitlist ? participationVi.slots.waitlistHint : participationVi.slots.requestHint}</p>}
          {handicap && <div className="mt-4"><BilliardsHandicapTerms handicap={handicap}/></div>}
          {groupOperation==="reconfirm" && running && <RunningDetails plan={running} />}
          {groupOperation==="reconfirm" && cycling && <CyclingDetails plan={cycling} startsAt={game.starts_at} timeZone={game.time_zone} />}
          {groupOperation==="reconfirm" && swimming && <SwimmingDetails plan={swimming} stroke={poolStroke.safeParse(game.assessment?.formatId).data} />}
          {pickleball && (pickleball.teamRule || !pickleball.acceptsNr) && <div className="mt-3 rounded-lg bg-slate-50 p-3 text-sm">
            <p>{pickleball.acceptsNr ? pickleballV5Vi.teamRuleHint : pickleballV5Vi.ratingNeeded} · {pickleballV5Vi.ratingTypes[pickleball.ratingType]}</p>
            <Link prefetch={false} className="sm-action-link mt-1" href={pickleballRatingPath(gameId, pickleball.ratingType)}>{pickleballV5Vi.enterRating}</Link>
          </div>}
          {!pickleball?.teamRule && (!groups || activityGroup) && <SlotForm gameId={gameId} action={action} waitlist={waitlist}
            revision={game.schedule_revision} capacity={game.positions} pilotMarker={marker} billiardsConsent={!!handicap}
            activityGroup={activityGroup} rideEntry={rideEntry} poolMinimum={swimming?.minimumContinuousMeters ?? undefined} />}
          {groups && !activityGroup && <p role="status" className="mt-3 text-sm">{participationVi.slots.messages.unavailable}</p>}
          {pickleball && <p className="mt-2 text-xs text-slate-600">{pickleballV5Vi.rosterPrivacy}</p>}
          {(pairContacts.length > 0 || pickleball?.mode === "fixed" || tennisPair || badmintonPair) && <details open={!!pickleball?.teamRule || undefined} className="mt-5 rounded-xl border border-slate-200 bg-white px-4 pb-3">
            <summary className="min-h-11 cursor-pointer py-2 font-semibold">{pairVi.title}</summary>
            <p className="mt-2 text-sm text-slate-600">{pickleball?.mode === "fixed" ? pickleballV5Vi.pairTerms : pairVi.help}</p>
            {badminton && <p className="mt-2 text-sm text-slate-600">
              {badminton.mode === "rotation" ? badmintonVi.rotatePair : badmintonVi.fixedPair}
            </p>}
            {tennisPair && <p className="mt-2 text-sm text-slate-600">{tennisV5Vi.pairTerms}</p>}
            {pairContacts.length ? <PairForm gameId={gameId} revision={game.schedule_revision} operations={["invite"]} contacts={pairContacts} />
              : <Link prefetch={false} href={playerSearchPath(game.sport_id)} className="sm-action-link mt-2">
                {pickleball ? pickleballV5Vi.partnerLink : pairVi.findPartner}
              </Link>}
            {contacts?.error && <p role="alert" className="mt-2 text-sm">{pairVi.status.error}</p>}
          </details>}
        </>
      )}
      <Link prefetch={false} href="/my-games" className="mt-5 inline-flex min-h-11 items-center text-sm font-semibold text-emerald-800">{participationVi.slots.myGames}</Link>
    </main>
  );
}
