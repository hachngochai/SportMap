import Link from "next/link";
import { CalendarDays, MapPin } from "lucide-react";
import { sessionLocationVi } from "@/i18n/session-location-vi";
import { formatCost } from "@/i18n/session-vi";
import type { vi } from "@/i18n/vi";
import { discoveryVi } from "@/i18n/discovery-vi";
import { participationVi } from "@/i18n/participation-vi";
import { productVi } from "@/i18n/product-vi";
import { ChipRow } from "@/modules/ui/chip-row";
import { ListCard } from "@/modules/ui/list-card";
import { SportIcon } from "@/modules/ui/sport-icon";
import type { GameResult, Sport } from "./contracts";
import {SportFacts} from "./sport-facts";
import {formatGameTime} from "@/i18n/game-time";
import {assessmentFacts} from "./sport-domain";
import {discoveryV2Vi} from "@/i18n/discovery-v2-vi";
import {badmintonVi} from "@/i18n/badminton-vi";
import {pickleballV5Vi} from "@/i18n/pickleball-v5-vi";
import {courtFieldsVi} from "@/i18n/court-fields-vi";
import {formatDupr, pickleballAllowsGuests} from "./pickleball/plan";
import {tennisV5Vi} from "@/i18n/tennis-v5-vi";
import {basketballV5Vi} from "@/i18n/basketball-v5-vi";
import {billiardsV5Vi} from "@/i18n/billiards-v5-vi";
import {outdoorRouteVi} from "@/i18n/outdoor-route-vi";
import {runSummary} from "./running/summary";
import {cyclingSummary} from "./cycling/summary";
import {swimmingSummary} from "./swimming/summary";
import {poolStroke} from "./swimming/plan";
import {swimmingV5Vi} from "@/i18n/swimming-v5-vi";
import {positionOpenings} from "./positions";
import {RecommendationReasons} from "@/modules/recommendations/reasons";

const distanceFormats = {
  "vi-VN": new Intl.NumberFormat("vi-VN", { maximumFractionDigits: 1 }),
  "en-GB": new Intl.NumberFormat("en-GB", { maximumFractionDigits: 1 }),
};

export function GameCard({ result: { game, distanceKm, pilotReceipt,skillMatch,recommendationReasons,liveState }, sport, language, copy, timeZone, selected, sample, canSignIn, now, boundary = null, highlight = false }: {
  result: GameResult; sport?: Sport; language: "vi" | "en"; copy: typeof vi; timeZone: string;
  selected: boolean; sample: boolean; canSignIn: boolean; now?: string; boundary?: string | null; highlight?: boolean;
}) {
  const canRequest = canSignIn && game.acceptsRequests;
  const waitlist = canRequest && game.openSlots === 0;
  const untilStart = now ? Date.parse(game.startsAt) - Date.parse(now) : NaN;
  const urgent = !sample && !game.title.vi.startsWith("[Mẫu]") && canRequest && game.openSlots > 0 && untilStart > 0 && untilStart <= 6 * 3_600_000;
  const locale = language === "vi" ? "vi-VN" : "en-GB";
  const path = "/games/" + encodeURIComponent(game.id);
  const badminton = game.brief?.badminton;
  const pickleball = game.brief?.pickleball;
  const tennis = game.brief?.tennis;
  const basketball = game.brief?.basketball;
  const billiards = game.brief?.billiards;
  const running = game.brief?.running;
  const cycling = game.brief?.cycling;
  const swimming = game.brief?.swimming;
  const showScopedRating = !pickleballAllowsGuests(pickleball);
  const openPositions = canRequest && !waitlist ? positionOpenings(game.positions) : null;
  const format = game.assessment && !cycling && !swimming ? assessmentFacts(game.assessment)[0] : undefined;
  const closedState = Boolean(liveState && ["closed","started","cancelled","full"].includes(liveState) && !waitlist) || (!sample && !canRequest);
  const statusTone = closedState ? "closed" : waitlist ? "waitlist" : urgent ? "urgent" : "open";
  const area = [...new Set([game.venue.area, game.venue.city].filter(Boolean))].join(" · ");
  return <ListCard title={game.title[language]} eyebrow={<><SportIcon sportId={game.sportId} fallback={sport?.icon} size={15} /><span>{sport?.name[language]}{format&&" · "+format}</span></>} href={sample ? undefined : path + (pilotReceipt ? "?journey=" + encodeURIComponent(pilotReceipt) : "")}
    id={"game-card-"+game.id} venueId={game.venue.id} selected={selected} className={highlight?"v6-highlight":undefined} footer={!sample && canRequest ?
      <Link prefetch={false} className="primary-button" href={path + "/join"}>{waitlist ? participationVi.slots.joinWaitlist : copy.requestSlotLink}</Link> : undefined}>
    <div className="card-meta"><time dateTime={game.startsAt}><CalendarDays size={15} aria-hidden="true" />{running||cycling?outdoorRouteVi.departure+" · ":""}{formatGameTime(game.startsAt,game.timeZone??timeZone,language,game.brief?.duration)}</time>
      <span className="card-status" data-status={statusTone}>{liveState && ["closed","started","cancelled","full"].includes(liveState) && !waitlist
        ? participationVi.lifecycle.states[liveState] : waitlist ? discoveryVi.waitlistStatus : !sample && !canRequest ? copy.registrationUnavailable : copy.spots(game.openSlots)}</span>
    </div>
    {urgent && <p className="text-xs font-semibold text-amber-800">{productVi.urgent}</p>}
    <p className="card-venue"><MapPin size={17} aria-hidden="true" /><span>{game.venue.name}<small>{area}</small></span></p>
    {game.venue.kind&&game.venue.kind!=="catalog"&&<p className="text-xs text-slate-600">{sessionLocationVi.labels[game.venue.kind]}</p>}
    {distanceKm !== undefined && <p className="text-xs text-slate-600">{copy.distance(distanceFormats[locale].format(distanceKm))}</p>}
    {openPositions && <p className="text-sm font-semibold text-emerald-800">{openPositions}</p>}
    <ChipRow items={[...(!game.assessment?[copy.levels[game.level]]:[]), ...(game.choices?.filter(choice=>choice.section!=="advanced"&&(!game.assessment||choice.id!=="format")).map(choice => choice.value[language]) ?? [])]} />
    {game.assessment&&!running&&!cycling&&!swimming&&<SportFacts compact omitFormat omitLevel={showScopedRating&&game.assessment.requirement==="any"} assessment={game.assessment}/>}
    {skillMatch==="unclassified"&&<p className="mt-2 text-sm text-amber-800">{discoveryV2Vi.unknownCard}</p>}
    <p className="mt-1 text-sm text-slate-700">{formatCost(game.brief)}</p>
    {badminton && <p className="text-xs font-semibold">
      {badmintonVi.modes[badminton.mode]} · {badmintonVi.courtSummary(badminton.courts.length)}
      {badminton.shuttleFee!=="unknown" && " · "+badmintonVi.shuttleFees[badminton.shuttleFee]}
    </p>}
    {badminton?.hostGuides && <p className="text-xs font-semibold">{badmintonVi.guideCard}</p>}
    {pickleball && <p className="text-xs font-semibold">
      {pickleball.program!=="social" && pickleballV5Vi.programs[pickleball.program]+" · "}
      {pickleballV5Vi.modes[pickleball.mode]} · {courtFieldsVi.courtSummary(pickleball.courts.length)} · {pickleball.acceptsNr ? pickleballV5Vi.nrYes : pickleballV5Vi.nrNo}
      {pickleball.teamRule && ` · DUPR ${formatDupr(pickleball.teamRule.minimum)}–${formatDupr(pickleball.teamRule.maximum)}`}
      {pickleball.cover!=="unknown"&&" · "+pickleballV5Vi.covers[pickleball.cover]}
    </p>}
    {tennis&&<p className="text-xs font-semibold">
      {tennis.recruitment==="fill-fourth"&&game.openSlots>0?tennisV5Vi.four:tennisV5Vi.programs[tennis.program]}
      {tennis.shelter!=="unknown"&&" · "+tennisV5Vi.shelters[tennis.shelter]}
    </p>}
    {basketball&&<p className="text-xs font-semibold">
      {basketballV5Vi.programs[basketball.program]} · {basketballV5Vi.courts[basketball.court]}
      {basketball.rotation&&" · "+basketballV5Vi.rotations[basketball.rotation]}
      {basketball.environment!=="unknown"&&" · "+basketballV5Vi.environments[basketball.environment]}
      {basketball.newcomers && " · " + basketballV5Vi.newcomers}
    </p>}
    {billiards&&<p className="text-xs font-semibold">
      {billiards.guide && billiardsV5Vi.guideAvailable + " · "}
      {billiards.target!==null?billiardsV5Vi.targetValue[billiards.discipline](billiards.target):billiardsV5Vi.tables(billiards.tables.length)}
      {billiards.costBasis!=="unknown"&&" · "+billiardsV5Vi.costBases[billiards.costBasis]}
    </p>}
    {running&&<p className="text-xs font-semibold">{runSummary(running)}</p>}
    {cycling&&<p className="text-xs font-semibold">{cyclingSummary(cycling)}</p>}
    {swimming&&<p className="text-xs font-semibold">{swimmingSummary(swimming,poolStroke.safeParse(game.assessment?.formatId).data)}
      {swimming.ticket!=="unknown"&&" · "+swimmingV5Vi.tickets[swimming.ticket]}</p>}
    {recommendationReasons && <RecommendationReasons reasons={recommendationReasons} sport={game.sportId} boundary={boundary}/>}
    {sample && <p className="text-xs text-slate-600">{copy.sampleDetail}</p>}
  </ListCard>;
}
