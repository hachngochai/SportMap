"use client";
import dynamic from "next/dynamic";
import Link from "next/link";
import {sessionVi} from "@/i18n/session-vi";
import {profileVi} from "@/i18n/profile-vi";
import {DomainFilter} from "@/modules/games/domain-filter";
import {assessmentSchema,type SportDomainFilter} from "@/modules/games/sport-domain";
import {SportFacts} from "@/modules/games/sport-facts";
import {AvailabilitySummary} from "./availability-summary";
import {timeDomainVi} from "@/i18n/time-domain-vi";
import { useActionState, useEffect, useState } from "react";
import { coreVi } from "@/i18n/core-vi";
import { playersVi as copy } from "@/i18n/players-vi";
import { vi } from "@/i18n/vi";
import { EmptyState } from "@/modules/ui/empty-state";
import { ListCard } from "@/modules/ui/list-card";
import { PlayerMiniAvatar } from "@/modules/media/profile-avatar";
import { ChipRow } from "@/modules/ui/chip-row";
import { uiVi } from "@/i18n/ui-vi";
const MapCanvas = dynamic(() => import("@/modules/map/map-canvas").then(module => module.MapCanvas), { ssr: false });
import { defaultRadiusKm, scanRadiiKm, type Bounds, type Point, type RadiusKm } from "@/modules/map/search";
import type { Sport } from "@/modules/games/contracts";
import { ReportForm } from "@/modules/trust/report-form";
import { StartDirectButton } from "@/modules/chat/start-direct-button";
import { findPlayers, invitePlayer, type FindResult } from "./actions";
import { styles, times, type PlayerCard, type Profile } from "./types";
import { coarsePlayPoint, playCell, playCellCenter, playerResultsTtlMs } from "./play-area";
import {useDeviceLocation} from "@/modules/map/use-device-location";
import {MapLocationControls,MapLocationLegend} from "@/modules/map/map-location-controls";
import {deviceSearchCenter,deviceMapPoint} from "@/modules/map/location-types";

import { billiardsDiscipline, compatibilityReasons, compatibilityScore, rankVisiblePlayers } from "./compatibility";

const field = "rounded-lg border border-slate-300 bg-white px-3 py-2";

function InviteButton({ id, sport }: { id: string; sport: string }) {
  const [result, action, busy] = useActionState(invitePlayer, null);
  return (
    <form action={action} className="mt-3">
      <input name="id" type="hidden" value={id} />
      <input name="sport" type="hidden" value={sport} />
      {result !== "sent" && result !== "existing" && <button className="filter-button" disabled={busy}>{copy.invite}</button>}
      {result && <p className="mt-1 text-sm" role="status">{copy[result]}</p>}
    </form>
  );
}

export function LegacyFinder({ sports, cities, bounds, profile, canReport, hasIntents, initialSport,aa=false }: {
  canReport: boolean; sports: Sport[]; cities: { id: string; label: string; point: Point }[]; bounds: Bounds; profile: (Pick<Profile, "city_id" | "visible" | "sports" | "play_cell" | "play_time" | "play_style"> & { levels: Record<string, string>; preferences: Record<string, string>;assessments?:Record<string,import("../games/sport-domain").SportAssessment[]>;availability?:import("../games/time-domain").WeeklyAvailability|null }) | null;
  hasIntents: boolean; initialSport?: string;
  aa?:boolean;
}) {
  const initialCity = cities.find(({ id }) => id === profile?.city_id);
  const [city, setCity] = useState(initialCity?.id ?? "");
  const [pin, setPin] = useState<Point | null>(playCellCenter(profile?.play_cell) ?? (initialCity ? coarsePlayPoint(initialCity.point) : null));
  const [focus, setFocus] = useState<Bounds | Point>(playCellCenter(profile?.play_cell) ?? initialCity?.point ?? bounds);
  const [radius, setRadius] = useState<RadiusKm>(defaultRadiusKm);
  const [sport, setSport] = useState(initialSport ?? profile?.sports[0] ?? sports[0]?.id ?? "");
  const [level, setLevel] = useState("");
  const [time, setTime] = useState("");
  const [style, setStyle] = useState("");
  const [domain,setDomain]=useState<SportDomainFilter>();
  const [overlapOnly,setOverlapOnly]=useState(false);
  const validDomain=!domain||assessmentSchema.safeParse(domain.assessment).success;
  const profileReturn="/account?from=players&returnTo="+encodeURIComponent("/players?sport="+sport);
  const [showMap, setShowMap] = useState(false);
  const deviceLocation=useDeviceLocation({bounds,autoLocate:false,onLocated:device=>{setFocus(deviceMapPoint(device));}});
  const [search, action, busy] = useActionState(findPlayers, null);
  const [submitted, setSubmitted] = useState({ sport, pin, radius, level, time, style,domain,overlapOnly });
  const current = submitted.sport === sport && submitted.pin === pin && submitted.radius === radius && submitted.level === level && submitted.time === time && submitted.style === style&&submitted.domain===domain&&submitted.overlapOnly===overlapOnly;
  const canInvite = profile?.visible && profile.play_cell && profile.sports.includes(sport);
  const [expired, setExpired] = useState<FindResult | null>(null);
  const isExpired = search !== null && expired === search;
  const [ranked, setRanked] = useState(false);
  const profileField = sports.find(item => item.id === sport)?.profileField;
  const preferences = profile?.sports.includes(sport)
    ? { time: profile.play_time, style: profile.play_style, level: profile.levels[sport], sport, preference: profile.preferences[sport],assessments:aa?profile.assessments?.[sport]??[]:undefined }
    : null;
  const matches: PlayerCard[] = current && !busy && search?.status === "ok" ? search.players.filter(player=>!isExpired||!player.anonymous&&player.publicProfile) : [];

  const discipline = !aa&&sport === "billiards" ? billiardsDiscipline(preferences?.preference) : null;
  const primaryMatches = discipline
    ? matches.filter(player => !player.anonymous && billiardsDiscipline(player.preference) === discipline)
    : matches;
  const primaryIds = new Set(primaryMatches.map(player => player.id));
  const otherMatches = discipline ? matches.filter(player => !primaryIds.has(player.id)) : [];
  const results = ranked && preferences ? rankVisiblePlayers(primaryMatches, preferences) : primaryMatches;
  const canRank = preferences && primaryMatches.some(player => compatibilityScore(player, preferences) !== null);
  const empty = current && !busy && !isExpired && search?.status === "ok" && matches.length === 0;
  const nextRadius = scanRadiiKm.find((value) => value > radius);

  useEffect(() => {
    if (search?.status !== "ok") return;
    const expire = () => { if (Date.now() >= search.expiresAt) setExpired(search); };
    const timer = window.setTimeout(() => setExpired(search), Math.min(playerResultsTtlMs, Math.max(0, search.expiresAt - Date.now())));
    document.addEventListener("visibilitychange", expire);
    return () => {
      window.clearTimeout(timer);
      document.removeEventListener("visibilitychange", expire);
    };
  }, [search]);

  return (
    <section id="player-search" className="mt-5 grid gap-4">
      <form action={action} onReset={event => event.preventDefault()} onSubmit={() => setSubmitted({ sport, pin, radius, level, time, style,domain,overlapOnly })} className="grid gap-3 rounded-xl border border-slate-200 bg-white p-4">
        <fieldset disabled={busy} className="grid gap-3 sm:grid-cols-3">
          <label className="grid gap-1 text-sm font-semibold">{copy.pin}
            <select id="legacy-search-city" className={field} value={city} onChange={(event) => {
              const selected = cities.find(({ id }) => id === event.target.value);
              setCity(event.target.value);
              deviceLocation.cancel();
              setPin(selected ? coarsePlayPoint(selected.point) : null);
              if (selected) setFocus(selected.point);
            }}>
              <option value="">{pin ? copy.custom : copy.missing}</option>
              {cities.map((item) => <option key={item.id} value={item.id}>{item.label}</option>)}
            </select>
          </label>
          <label className="grid gap-1 text-sm font-semibold">{copy.sport}
            <select className={field} name="sport" value={sport} onChange={(event) => { setSport(event.target.value); setLevel("");setDomain(undefined); }}>
              {sports.map((item) => <option key={item.id} value={item.id}>{item.name.vi}</option>)}
            </select>
          </label>
          <label className="grid gap-1 text-sm font-semibold">{copy.radius}
            <select className={field} name="radius" value={radius} onChange={(event) => setRadius(Number(event.target.value) as RadiusKm)}>
              {scanRadiiKm.map((km) => <option key={km} value={km}>{km} km</option>)}
            </select>
          </label>
        </fieldset>
        <fieldset disabled={busy} className="grid gap-3 sm:grid-cols-3">
          {!aa&&<label className="grid gap-1 text-sm font-semibold">{coreVi.level}
            <select name="level" className={field} value={level} onChange={event=>setLevel(event.target.value)}>
              <option value="">{copy.anyLevel}</option>
              {(sports.find(item=>item.id===sport)?.skillLevels ?? []).map(value=><option key={value} value={value}>{(vi.levels as Record<string,string>)[value] ?? value}</option>)}
            </select>
          </label>}
          {!aa&&<label className="grid gap-1 text-sm font-semibold">{copy.time}
            <select name="time" className={field} value={time} onChange={event=>setTime(event.target.value)}>
              <option value="">{copy.anyTime}</option>
              {times.map(value=><option key={value} value={value}>{copy.times[value]}</option>)}
            </select>
          </label>}
          <label className="grid gap-1 text-sm font-semibold">{copy.style}
            <select name="style" className={field} value={style} onChange={event=>setStyle(event.target.value)}>
              <option value="">{copy.anyStyle}</option>
              {styles.map(value=><option key={value} value={value}>{copy.styles[value]}</option>)}
            </select>
          </label>
        </fieldset>
        {aa&&<><input type="hidden" name="domain_filter" value={domain?JSON.stringify(domain):""}/><DomainFilter key={sport} sportId={sport} value={domain} onChange={setDomain}/></>}
        {aa&&<div><h3 className="text-sm font-semibold">{timeDomainVi.ownSchedule}</h3><AvailabilitySummary schedule={profile?.availability} legacy={profile?copy.times[profile.play_time]:timeDomainVi.unknown}/><label className="mt-2 flex min-h-11 items-center gap-2 text-sm"><input type="checkbox" name="overlap_only" checked={overlapOnly} disabled={!profile?.availability} onChange={e=>setOverlapOnly(e.target.checked)}/>{timeDomainVi.filter}</label>{!profile?.availability&&<p className="text-xs text-slate-600">{timeDomainVi.needSchedule} <Link href={profileReturn} className="underline">{timeDomainVi.edit}</Link></p>}</div>}
        <input type="hidden" name="search_cell" value={pin ? playCell(pin) ?? "" : ""} />
        <div className="flex flex-wrap gap-2">
          <button type="submit" className="primary-button" disabled={busy || !pin || !sport||!validDomain}>{busy ? copy.searching : copy.search}</button>
          <button type="button" className="filter-button" aria-expanded={showMap} onClick={() => {deviceLocation.cancel();setShowMap(!showMap);}}>{showMap ? copy.hideMap : copy.openMap}</button>
        </div>
      </form>
      {showMap && <><div className="relative"><MapCanvas state={{ countryBounds:bounds,focus,deviceLocation:deviceLocation.device, pin, radiusKm: radius, canPin: true, venues: [], selectedVenueId: null, venueButtonLabel: () => "" }}
        events={{ onInteract:deviceLocation.cancel,onPin: (next) => { if (!busy) { deviceLocation.cancel();setCity(""); setPin(coarsePlayPoint(next)); } }, onBounds: () => {}, onVenue: () => {} }} labels={vi} />
        <MapLocationControls location={deviceLocation} onSearch={()=>{if(deviceLocation.device){deviceLocation.cancel();setCity("");setPin(coarsePlayPoint(deviceSearchCenter(deviceLocation.device).point));}}}/>
      </div><MapLocationLegend/></>}
      {current && !busy && search && <div role="status" className="text-sm text-slate-700">
        {isExpired&&!matches.length ? copy.resultsExpired : search.status !== "ok" ? copy[search.status === "region_unavailable" ? "failed" : search.status] : matches.length ? (sport === "billiards" ? copy.billiardsResults : copy.resultsFound) : ""}
      </div>}
      {!search && <EmptyState message={uiVi.chooseArea} action={!profile ? <Link className="primary-button" href={profileReturn}>{uiVi.setupProfile}</Link> : undefined} />}
      {empty && <EmptyState message={copy.empty} action={nextRadius ? <button type="button" className="filter-button" onClick={() => setRadius(nextRadius)}>{vi.expand(nextRadius)}</button>
        : hasIntents ? <Link href={`/intents?sport=${encodeURIComponent(sport)}`} className="filter-button">{coreVi.intents}</Link> : undefined} />}
      {matches.length > 0 && !canInvite && <p className="text-sm text-slate-600">{aa?profileVi.inviteHelp:copy.inviteHelp} <Link href={profileReturn} className="font-semibold underline">{sessionVi.completeProfile}</Link></p>}
      {canRank && <div className="grid gap-1 text-sm">
        <label className="flex items-center gap-2 font-semibold">
          <input type="checkbox" checked={ranked} onChange={event => setRanked(event.target.checked)} />
          {copy.rankCompatibility}
        </label>
        {ranked && <p className="text-slate-600">{copy.compatibilityHelp}</p>}
      </div>}
      {matches.length > 0 && sport === "billiards" && !discipline && <p className="text-sm text-slate-600">
        {copy.selectDisciplineHelp} <Link href={profileReturn} className="font-semibold underline">{sessionVi.completeProfile}</Link>
      </p>}
      {matches.length > 0 && discipline ? <>
        <section aria-label={copy.sameDiscipline(copy.billiardsDisciplines[discipline])}>
          <h2 className="mb-2 font-semibold">{copy.sameDiscipline(copy.billiardsDisciplines[discipline])}</h2>
          {results.length ? renderCards(results) : <p className="text-sm text-slate-600">
            {copy.noSameDiscipline(copy.billiardsDisciplines[discipline])}
          </p>}
        </section>
        {otherMatches.length > 0 && <details className="rounded-xl border border-slate-200 p-3">
          <summary className="cursor-pointer font-semibold">{copy.otherDisciplines}</summary>
          <p className="my-2 text-sm text-slate-600">{copy.otherDisciplinesHelp}</p>
          {renderCards(otherMatches)}
        </details>}
      </> : results.length > 0 && renderCards(results)}
    </section>
  );

  function renderCards(players: PlayerCard[]) {
    return (
      <ul className="grid gap-3 sm:grid-cols-2">
        {players.map((player) => {
          const reasons = ranked && preferences ? compatibilityReasons(player, preferences) : null;
          return <ListCard as="li" key={player.id} title={player.anonymous ? copy.anonymous : player.alias} className="deferred-card"
            footer={canInvite ? <StartDirectButton key={player.id + sport} profile={player.id} sport={sport} /> : undefined}>
            {player.anonymous ? (
              <>
                <p className="mt-1 text-sm text-slate-700">{copy.anonymousHelp}</p>
              </>
            ) : <>
              <div className="flex items-center gap-2 font-semibold">
                <PlayerMiniAvatar
                  src={player.has_avatar ? `/api/players/avatar/${encodeURIComponent(player.id)}/${encodeURIComponent(sport)}${player.avatar_tag ? `?v=${encodeURIComponent(player.avatar_tag)}` : ""}` : undefined}
                  name={player.alias}
                  size={34}
                />
                <span>{player.alias}{player.demo && <span className="ml-2 text-xs text-slate-600">{copy.demo}</span>}</span>
              </div>
              {player.publicProfile&&<Link prefetch={false} href={`/players/${player.id}`} className="sm-action-link mt-2">{profileVi.view}</Link>}
              {player.assessments?.map((a,index)=><SportFacts key={index} assessment={a}/>)}
              {aa&&<><AvailabilitySummary schedule={player.availability} legacy={copy.times[player.time]}/><p className="mt-2 text-xs text-slate-600">{player.scheduleMatch==="overlap"?timeDomainVi.overlap:player.scheduleMatch==="none"?timeDomainVi.noOverlap:timeDomainVi.unknownOverlap}</p></>}
              <p className="mt-1 text-sm text-slate-700">{copy.matchedArea} · {player.city} · {copy.times[player.time]} · {copy.styles[player.style]}</p>
              <ChipRow items={[player.level ? (vi.levels as Record<string,string>)[player.level] ?? player.level : null, profileField?.options.find(option => option.id === player.preference)?.label.vi]} />
              {reasons && <p className="mt-1 text-xs text-slate-600">{copy.compatibilityScore(reasons.length)}</p>}
              {reasons && reasons.length > 0 && <p className="text-xs text-slate-600">{reasons.map((reason) => copy.compatibilityReasons[reason]).join(" · ")}</p>}
              {player.trust && <p className="mt-2 text-xs text-slate-600">{coreVi.trust} · {player.trust.score === null ? coreVi.insufficient : player.trust.score + "%"} · {coreVi.trustCounts(player.trust.attended,player.trust.absent)}</p>}
              {player.bio && <p className="mt-2 wrap-anywhere whitespace-pre-wrap text-sm text-slate-700">{player.bio}</p>}
              {player.level && <p className="mt-1 text-xs text-slate-600">{copy.selfReported} · {(vi.levels as Record<string,string>)[player.level] ?? player.level}</p>}
            </>}
            {(canInvite || canReport && !player.anonymous) && <details className="mt-3"><summary className="cursor-pointer text-sm text-slate-600">{uiVi.moreActions}</summary>
              {canInvite && <InviteButton key={sport} id={player.id} sport={sport} />}
              {canReport && !player.anonymous && <ReportForm kind="profile" id={player.id} />}
            </details>}
          </ListCard>;
        })}
      </ul>
    );
  }
}
