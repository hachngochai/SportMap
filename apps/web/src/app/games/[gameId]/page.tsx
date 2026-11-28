import { CalendarDays, MapPin, Navigation, Ticket, Users } from "lucide-react";
import { googleMapsDirectionsUrl, googleMapsPlaceUrl } from "@/modules/map/external-maps";
import {uxV4Vi as v4} from "@/i18n/ux-v4-vi";
import {GameMemberActions} from "@/modules/games/game-member-actions";
import { positionVi } from "@/i18n/position-vi";
import {SportFacts} from "@/modules/games/sport-facts";
import { positions } from "@/modules/games/positions";
import Link from "next/link";
import type { Metadata } from "next";
import {formatCost,briefFacts,sessionVi} from "@/i18n/session-vi";
import { ShareGame } from "@/modules/games/share-game";
import { pilotJourneysEnabled } from "@/modules/games/pilot-journeys";
import { productVi } from "@/i18n/product-vi";
import { notFound } from "next/navigation";
import { vi } from "@/i18n/vi";
import { participationVi } from "@/i18n/participation-vi";
import { authConfig } from "@/modules/auth/config";
import { PaceCheck } from "@/modules/games/pace-check";
import { GameDescription } from "@/modules/games/game-description";
import { loadPublicCover, loadPublicGame, publicCoverPath } from "@/modules/games/public-game";
import { PageBackButton } from "@/app/page-back-button";
import { gameNavigationSource, navigationPaths } from "@/app/navigation";
import { sessionCapacityVi } from "@/i18n/session-capacity-vi";
import { sessionLocationVi } from "@/i18n/session-location-vi";
import { gameCoverVi } from "@/i18n/game-cover-vi";
import { PickleballDetails } from "@/modules/games/pickleball/details";
import { pickleballAllowsGuests } from "@/modules/games/pickleball/plan";
import { TennisDetails } from "@/modules/games/tennis/details";
import { BasketballDetails, BasketballParticipation } from "@/modules/games/basketball/details";
import { BilliardsDetails, BilliardsPreparation } from "@/modules/games/billiards/details";
import { OutdoorStartTimes } from "@/modules/games/outdoor-route-details";
import { RunningDetails } from "@/modules/games/running/details";
import { runSummary } from "@/modules/games/running/summary";
import { CyclingDetails, CyclingPreparation } from "@/modules/games/cycling/details";
import { cyclingSummary } from "@/modules/games/cycling/summary";
import { SwimmingDetails } from "@/modules/games/swimming/details";
import { swimmingSummary } from "@/modules/games/swimming/summary";
import { swimmingV5Vi } from "@/i18n/swimming-v5-vi";
import { poolStroke } from "@/modules/games/swimming/plan";
import { verifiedPoolDepth } from "@/modules/games/swimming/venue-evidence";
import { verifiedTennisCourts } from "@/modules/games/tennis/venue-evidence";
import { formatGameTime } from "@/i18n/game-time";
import { BadmintonDetails, BadmintonParticipation } from "@/modules/games/badminton/details";
import { pickleballV5Vi } from "@/i18n/pickleball-v5-vi";
import {LiveRouteRefresh} from "@/modules/live/provider";
import {SportIcon} from "@/modules/ui/sport-icon";

const dateFormats = new Map<string, Intl.DateTimeFormat>();
function dateFormat(style: "medium" | "full", zone: string) {
  const key = style + "|" + zone;
  let format = dateFormats.get(key);
  if (!format) {
    format = new Intl.DateTimeFormat("vi-VN", { dateStyle: style, timeStyle: "short", timeZone: zone });
    if (dateFormats.size >= 32) dateFormats.clear();
    dateFormats.set(key, format);
  }
  return format;
}

export async function generateMetadata({ params }: { params: Promise<{ gameId: string }> }): Promise<Metadata> {
  const { gameId } = await params;
  const game = await loadPublicGame(gameId);
  if (!game) return {};

  const origin = authConfig()?.origin;
  const date = dateFormat("medium", game.time_zone);
  const status = game.state === "open" && !game.accepts_requests
    ? vi.registrationUnavailable : participationVi.lifecycle.states[game.state];
  const title = `${game.title} · SportMap`;
  const description = [game.venue, game.city, date.format(new Date(game.starts_at)), status].join(" · ");
  const url = origin ? new URL("/games/" + encodeURIComponent(gameId), origin) : undefined;
  const publicCover = await loadPublicCover(gameId);
  const image = publicCover
    ? { url: publicCoverPath(gameId, publicCover), width: 512, height: 288, alt: gameCoverVi.title }
    : { url: "/share-game.png", width: 1200, height: 630, alt: productVi.sharePosterAlt };

  return {
    title,
    description,
    alternates: url ? { canonical: url } : undefined,
    openGraph: {
      type: "website", siteName: "SportMap", title, description, url,
      images: origin ? [{ ...image, url: new URL(image.url, origin) }] : undefined,
    },
  };
}

export default async function GamePage({ params, searchParams }: {
  params: Promise<{ gameId: string }>;
  searchParams: Promise<{ created?: string; from?: string | string[]; journey?: string | string[] }>;
}) {
  const { gameId } = await params;
  const game = await loadPublicGame(gameId);
  if (!game) notFound();

  const fastest = game.brief?.pace_min;
  const slowest = game.brief?.pace_max;
  const showPaceCheck = (game.state === "open" || game.state === "full")
    && typeof fastest === "number" && typeof slowest === "number";
  const showSportGuidance = game.state === "open" || game.state === "full";
  const hasRatingRange = typeof game.brief?.dupr_min === "number" && typeof game.brief?.dupr_max === "number";
  const copy = participationVi.lifecycle;
  const canRequest = authConfig() !== null && game.accepts_requests;
  const query = await searchParams;
  const badminton = game.brief.badminton;
  const pickleball = game.brief.pickleball;
  const tennis = game.brief.tennis;
  const basketball = game.brief.basketball;
  const billiards = game.brief.billiards;
  const running = game.brief.running;
  const cycling = game.brief.cycling;
  const swimming = game.brief.swimming;
  const stroke = swimming ? poolStroke.safeParse(game.assessment?.formatId).data : undefined;
  const outdoorRoute = running?.route ?? cycling?.route;
  const overview = running ? runSummary(running) : cycling ? cyclingSummary(cycling)
    : swimming ? swimmingSummary(swimming, stroke) : null;
  const minimumSwim = swimming?.minimumContinuousMeters;
  const [actions,tennisCourts,poolDepth] = await Promise.all([
    GameMemberActions({game,gameId,query}),
    tennis && (!game.facts?.location_kind || game.facts.location_kind==="catalog") ? verifiedTennisCourts(gameId,tennis.courts) : [],
    swimming?.length && (!game.facts?.location_kind || game.facts.location_kind==="catalog") ? verifiedPoolDepth(gameId) : null,
  ]);
  const source = gameNavigationSource(query.from);
  const back = source ?? "explore";
  const time = dateFormat("full", game.time_zone);

  const locationKind = game.facts?.location_kind;
  const addressLabel = locationKind && locationKind !== "catalog" ? sessionLocationVi.detailAddress[locationKind] : v4.address;
  const point = game.facts?.location_point;
  const cancelled = game.state === "cancelled";
  return (
    <main className="mx-auto w-full max-w-3xl px-4 py-4 sm:px-6 sm:py-8">
      <PageBackButton href={navigationPaths[back]} label={productVi.sections[back]} />
      <article className="mt-4 rounded-2xl border border-slate-200 bg-white p-5 sm:p-8 sm:shadow-sm">
        <p className={"text-sm font-semibold " + (cancelled ? "text-amber-800" : "text-emerald-800")}>
          {game.state === "open" && !canRequest ? vi.registrationUnavailable : copy.states[game.state]}
        </p>
        {!cancelled && game.schedule_revision > 0 && <p className="mt-2 text-sm font-semibold text-amber-800">{participationVi.schedule.updated}</p>}
        <h1 className="mt-2 break-words text-2xl font-extrabold text-slate-950 sm:text-3xl">{game.title}</h1>
        <LiveRouteRefresh/>
        {cancelled && (
          <div className="mt-3 grid gap-1 rounded-lg bg-amber-50 p-3 text-sm text-amber-950">
            {game.cancellation_reason && <p className="font-semibold">{copy.reason} · {copy.reasons[game.cancellation_reason]}</p>}
            <p>{copy.cancelledHint}</p>
          </div>
        )}
        <div className="sm-game-facts">
          <div className="sm-game-fact">
            <CalendarDays size={18} aria-hidden="true" className="mt-0.5 shrink-0 text-emerald-700" />
            <div className="grid min-w-0 gap-1">
              {game.facts?.sport_name && <p className="inline-flex items-center gap-1.5 font-semibold"><SportIcon sportId={game.sport_id} size={15} /><span>{v4.sport}: {game.facts.sport_name}</span></p>}
              {outdoorRoute ? <OutdoorStartTimes route={outdoorRoute} startsAt={game.starts_at} timeZone={game.time_zone} />
                : <time dateTime={new Date(game.starts_at).toISOString()}>{tennis
                ? formatGameTime(game.starts_at,game.time_zone,"vi",game.brief.duration)
                : time.format(new Date(game.starts_at))}</time>}
            </div>
          </div>
          <div className="sm-game-fact">
            <MapPin size={18} aria-hidden="true" className="mt-0.5 shrink-0 text-emerald-700" />
            <div className="grid min-w-0 gap-1 break-words">
              <p className="font-semibold">{game.venue} · {game.city}</p>
              {game.facts?.address && <p>{addressLabel}: {game.facts.address}</p>}
              {locationKind && locationKind !== "catalog" && <p className="text-slate-600">{sessionLocationVi.labels[locationKind]}</p>}
              {point && (
                <div className="mt-0.5 flex flex-wrap items-center gap-x-4 gap-y-1">
                  <a
                    className="sm-action-link inline-flex items-center gap-1.5"
                    href={googleMapsPlaceUrl({
                      point,
                      name: game.venue,
                      area: game.facts?.address,
                      city: game.city,
                      googleMapsCid: game.facts?.google_maps_cid,
                      kind: locationKind,
                    })}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    <MapPin size={14} aria-hidden="true" />
                    {sessionLocationVi.mapDirections}
                  </a>
                  <a
                    className="sm-action-link inline-flex items-center gap-1.5"
                    href={googleMapsDirectionsUrl({
                      point,
                      name: game.venue,
                      area: game.facts?.address,
                      city: game.city,
                      googleMapsCid: game.facts?.google_maps_cid,
                      kind: locationKind,
                    })}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    <Navigation size={14} aria-hidden="true" />
                    {sessionLocationVi.googleDirections}
                  </a>
                </div>
              )}
            </div>
          </div>
          {(game.state === "open" || game.facts?.capacity) && (
            <div className="sm-game-fact">
              <Users size={18} aria-hidden="true" className="mt-0.5 shrink-0 text-emerald-700" />
              <div className="grid min-w-0 gap-1">
                {game.state === "open" && <p className="font-semibold">{vi.spots(game.open_slots)}</p>}
                {game.facts?.capacity && <p>{sessionCapacityVi.summary(game.facts.capacity.participantLimit, game.facts.capacity.simultaneous)}</p>}
              </div>
            </div>
          )}
          <div className="sm-game-fact">
            <Ticket size={18} aria-hidden="true" className="mt-0.5 shrink-0 text-emerald-700" />
            <div className="grid min-w-0 gap-1">
              <p className="font-semibold">{formatCost(game.brief)}</p>
              {overview && <p className="font-semibold">{overview}</p>}
              {minimumSwim != null && <p>{swimmingV5Vi.minimumValue(minimumSwim)}</p>}
            </div>
          </div>
        </div>
        {!outdoorRoute&&!swimming&&<SportFacts assessment={game.assessment} legacy={vi.levels[game.level]}
          omitLevel={game.assessment?.requirement==="any"&&!pickleballAllowsGuests(pickleball)}/>}
        {badminton && <BadmintonParticipation plan={badminton} />}
        {pickleball && pickleball.program!=="social" && <p className="mt-2 text-sm font-semibold">{pickleballV5Vi.programs[pickleball.program]}</p>}
        {basketball && <BasketballParticipation plan={basketball} />}
        {billiards && <BilliardsPreparation plan={billiards} />}
        {cycling && <CyclingPreparation plan={cycling} />}
        {game.positions && (game.state === "open" || game.state === "full") && <section className="mt-3 text-sm">
          <h2 className="font-semibold">{positionVi.heading}</h2>
          <ul className="mt-1 flex flex-wrap gap-x-4 gap-y-1">{positions.map(position => {
            const capacity = game.positions?.[position];
            return capacity && capacity.total > 0 && <li key={position}>{positionVi.labels[position]} · {positionVi.capacity(capacity.open,capacity.total)}</li>;
          })}</ul>
        </section>}
        {actions}
        {badminton && <BadmintonDetails plan={badminton} />}
        {pickleball && <PickleballDetails plan={pickleball} />}
        {tennis&&<TennisDetails plan={tennis} evidence={tennisCourts} showFeeParts={game.brief.cost==="estimate"||game.brief.cost==="shared"} />}
        {basketball && <BasketballDetails plan={basketball} />}
        {billiards && <BilliardsDetails plan={billiards} />}
        {running&&<RunningDetails plan={running} showOverview={false} />}
        {cycling&&<CyclingDetails plan={cycling} startsAt={game.starts_at} timeZone={game.time_zone} showOverview={false} />}
        {swimming&&<SwimmingDetails plan={swimming} depth={poolDepth} showOverview={false} />}
        {game.choices.length > 0 && (
          <dl className="mt-3 space-y-2 text-sm text-slate-700">
            {game.choices.map(({ id, label, value }) => (
              <div key={id} className="flex flex-wrap gap-x-2">
                <dt className="font-semibold">{label.vi}</dt><dd>{value.vi}</dd>
              </div>
            ))}
          </dl>
        )}
        {briefFacts(game.brief).map(fact=><p key={fact} className="mt-1 text-sm text-slate-700">{fact}</p>)}
        {game.brief?.booking==="host-confirmed"&&<p className="mt-2 text-sm">{sessionVi.hostClaim}</p>}
        {showSportGuidance && game.sport_id === "swimming" &&
          <p className="mt-2 text-sm text-slate-700">{sessionVi.poolSafety}</p>}
        {showSportGuidance && game.sport_id === "pickleball" && !game.brief?.pickleball &&
          <p className="mt-2 text-sm text-slate-700">{hasRatingRange ? sessionVi.declaredRatingRequirement : sessionVi.noRatingRequirement}</p>}
        {showPaceCheck && <PaceCheck key={gameId} fastest={fastest} slowest={slowest} />}
        <GameDescription text={game.description} />
        {!cancelled && <div className="mt-4 border-t border-slate-200 pt-3">
          <a href={`/games/${gameId}/calendar.ics`} download className="sm-action-link">{vi.addCalendar}</a>
          <p className="mt-1 text-xs text-slate-600">{vi.calendarHelp}</p>
        </div>}
        <ShareGame gameId={gameId} title={game.title} pilotSource={pilotJourneysEnabled()} />
      </article>
    </main>
  );
}
