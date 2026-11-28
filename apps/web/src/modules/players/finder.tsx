"use client";
import dynamic from "next/dynamic";
const LegacyFinder=dynamic(()=>import("./legacy-finder").then(module=>module.LegacyFinder));
import {aaVi as aaCopy} from "@/i18n/aa-vi";
import {MapLauncher} from "@/modules/map/map-launcher";
import {FilterDialog} from "@/modules/ui/filter-dialog";
const AreaFilter=dynamic(()=>import("@/modules/map/area-filter").then(module=>module.AreaFilter),{ssr:false});
import {RegionPicker} from "@/modules/map/region-picker";
import {regionArea} from "@/modules/map/search-region";
import { playerSearchState, type PlayerSearchState } from "./search-input";
import type {AreaDraft} from "@/modules/map/discovery-filters";
const SearchCriteriaPicker=dynamic(()=>import("@/modules/games/search-criteria-picker").then(module=>module.SearchCriteriaPicker),{ssr:false});
import { criteriaSummary, enduranceSearchLabel } from "@/modules/games/search-criteria";
import {uxV3Vi as v3} from "@/i18n/ux-v3-vi";
import { discoveryVi } from "@/i18n/discovery-vi";
import Link from "next/link";
import {sessionVi} from "@/i18n/session-vi";
import {profileVi} from "@/i18n/profile-vi";
import {SportFacts} from "@/modules/games/sport-facts";
import {AvailabilitySummary} from "./availability-summary";
import {timeDomainVi} from "@/i18n/time-domain-vi";
import { useActionState, useEffect, useState,useRef } from "react";
import { coreVi } from "@/i18n/core-vi";
import { playersVi as copy } from "@/i18n/players-vi";
import { vi } from "@/i18n/vi";
import { EmptyState } from "@/modules/ui/empty-state";
import { ListCard } from "@/modules/ui/list-card";
import { ChipRow } from "@/modules/ui/chip-row";
import { AppliedFilter } from "@/modules/ui/applied-filter";
import { useRouteScroll } from "@/modules/ui/use-route-scroll";
import { uiVi } from "@/i18n/ui-vi";
import { redesignVi } from "@/i18n/redesign-vi";
import { Award, CalendarDays, MapPin, Search, UserRound } from "lucide-react";
import { PlayerMiniAvatar } from "@/modules/media/profile-avatar";
import { cueMascot, cueMascotForSport } from "@/modules/ui/mascot-motion";
import { scanRadiiKm, type Bounds, type Point } from "@/modules/map/search";
import type { Sport } from "@/modules/games/contracts";
import { ReportForm } from "@/modules/trust/report-form";
import { StartDirectButton } from "@/modules/chat/start-direct-button";
import { findPlayers, invitePlayer, type FindResult } from "./actions";
import { styles, times, type PlayerCard, type Profile } from "./types";
import { coarsePlayPoint, playerResultsTtlMs } from "./play-area";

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

export function Finder(props:Parameters<typeof AreaFinder>[0]){
  return props.aa?<AreaFinder {...props}/>:<LegacyFinder {...props}/>;
}

function AreaFinder({ sports, cities, bounds, profile, canReport, hasIntents, initialSport,aa=false }: {
  canReport: boolean; sports: Sport[]; cities: { id: string; label: string; point: Point }[]; bounds: Bounds; profile: (Pick<Profile, "city_id" | "visible" | "sports" | "play_cell" | "play_time" | "play_style"> & { levels: Record<string, string>; preferences: Record<string, string>;assessments?:Record<string,import("../games/sport-domain").SportAssessment[]>;availability?:import("../games/time-domain").WeeklyAvailability|null }) | null;
  hasIntents: boolean; initialSport?: string;
  aa?:boolean;
}) {
  const country={bounds,anchors:cities,name:{vi:"Vi\u1ec7t Nam",en:"Vietnam"},timeZone:"Asia/Ho_Chi_Minh",currency:"VND"};
  const [draft, setDraft] = useState<PlayerSearchState>(() => ({
    area: { mode: "all" }, areaLabel: "", sport: initialSport ?? profile?.sports[0] ?? sports[0]?.id ?? "",
    criteria: undefined, level: "", time: "", style: "", overlapOnly: false,
  }));
  const { area, areaLabel, criteria, sport, level, time, style, overlapOnly } = draft;
  const [mapDraft,setMapDraft]=useState<AreaDraft|null>(null),[skillOpen,setSkillOpen]=useState(false);
  const formRef=useRef<HTMLFormElement>(null),opener=useRef<HTMLElement|null>(null);
  const regionRef = useRef<HTMLDivElement>(null), styleRef = useRef<HTMLSelectElement>(null);
  const scheduleRef = useRef<HTMLDetailsElement>(null), criteriaRef = useRef<HTMLDivElement>(null);
  const [showMap,setShowMap]=useState(false),[desktop,setDesktop]=useState(false);const mapScroll=useRef(0);
  useEffect(()=>{const media=window.matchMedia("(min-width:1024px)"),change=()=>setDesktop(media.matches);change();media.addEventListener("change",change);return()=>media.removeEventListener("change",change);},[]);
  const closeMap=()=>{
    setShowMap(false);setMapDraft(null);
    if(desktop) requestAnimationFrame(()=>{
      opener.current?.focus({preventScroll:true});
      window.scrollTo({top:mapScroll.current,behavior:"instant"});
    });
  };
  const openMap=(button:HTMLElement)=>{mapScroll.current=window.scrollY;opener.current=button;setMapDraft({center:area.mode==="radius"?area.center:null,radius:area.mode==="radius"?area.radiusKm:3,label:areaLabel});setShowMap(true);};
  const [search,action,busy]=useActionState(findPlayers,null);
  const scope = JSON.stringify(draft);
  const [submitted, setSubmitted] = useState<PlayerSearchState | null>(null);
  const current = !submitted || JSON.stringify(submitted) === scope;
  const [returnPath,setReturnPath]=useState("/players");
  const profileReturn="/account/edit?from=players&returnTo="+encodeURIComponent(returnPath);
  const [autoSubmit, setAutoSubmit] = useState(false);
  const [scrollTarget, setScrollTarget] = useState<{ y: number; key: number } | null>(null);
  const catalogIds = sports.map(item => item.id).join(",");
  useRouteScroll(scrollTarget, current && !busy && search !== null);
  useEffect(() => {
    const url = new URL(location.href), raw = url.searchParams.get("search");
    setReturnPath(url.pathname + url.search);
    const y: unknown = window.history.state?.sportmapFinderScroll;
    if (raw && raw.length <= 6000) {
      let parsed: unknown;
      try { parsed = JSON.parse(raw); } catch { return; }
      const saved = playerSearchState.safeParse(parsed);
      if (!saved.success || !catalogIds.split(",").includes(saved.data.sport)) return;
      if (typeof y === "number" && Number.isFinite(y) && y > 0 && url.hash !== "#player-invites-panel") {
        setScrollTarget({ y, key: Date.now() });
      }
      setDraft(saved.data);
      setAutoSubmit(true);
      return;
    }
    const shortSport = url.searchParams.get("sport");
    const shortStyle = url.searchParams.get("style") ?? "";
    const shortTime = url.searchParams.get("time") ?? "";
    const shortLevel = url.searchParams.get("level") ?? "";
    const shortOverlap = url.searchParams.get("overlap") === "1";
    if (shortSport && catalogIds.split(",").includes(shortSport) && (shortStyle || shortTime || shortLevel || shortOverlap)) {
      const saved = playerSearchState.safeParse({
        area: { mode: "all" }, areaLabel: "", sport: shortSport,
        level: shortLevel, time: shortTime, style: shortStyle, overlapOnly: shortOverlap,
      });
      if (!saved.success) return;
      if (typeof y === "number" && Number.isFinite(y) && y > 0 && url.hash !== "#player-invites-panel") {
        setScrollTarget({ y, key: Date.now() });
      }
      setDraft(saved.data);
      setAutoSubmit(true);
    }
  }, [catalogIds]);
  useEffect(() => {
    if (!autoSubmit || busy) return;
    setAutoSubmit(false);
    formRef.current?.requestSubmit();
  }, [autoSubmit, busy]);

  function updateSearch(patch: Partial<PlayerSearchState>, submit = false) {
    setDraft(value => ({ ...value, ...patch }));
    if (submit) setAutoSubmit(true);
  }
  function rememberScroll() {
    if (location.pathname !== "/players") return;
    window.history.replaceState({ ...window.history.state, sportmapFinderScroll: window.scrollY }, "", location.href);
  }
  function openCriteria(button: HTMLElement) {
    opener.current = button;
    setSkillOpen(true);
  }
  function clearApplied(patch: Partial<PlayerSearchState>) {
    formRef.current?.querySelector<HTMLButtonElement>('button[type="submit"]')?.focus({ preventScroll: true });
    updateSearch(patch, true);
  }
  function applyMap() {
    const point = mapDraft?.center ? coarsePlayPoint(mapDraft.center) : null;
    if (!point || !mapDraft || busy) return;
    updateSearch({ area: { mode: "radius", center: { lng: Number(point.lng.toFixed(2)), lat: Number(point.lat.toFixed(2)) },
      radiusKm: mapDraft.radius }, areaLabel: mapDraft.label }, true);
    closeMap();
  }
  const [previous,setPrevious]=useState<Extract<FindResult,{status:"ok"}>|null>(null);
  useEffect(()=>{if(search?.status==="ok")setPrevious(search);},[search]);
  const visibleSearch=search?.status==="ok"?search:previous;
  const [expired, setExpired] = useState<FindResult | null>(null);
  const isExpired = visibleSearch !== null && expired === visibleSearch;
  const [ranked, setRanked] = useState(false);
  const resultSport = visibleSearch?.sport ?? sport;
  const canInvite = profile?.visible && profile.play_cell && profile.sports.includes(resultSport);
  const profileField = sports.find(item => item.id === resultSport)?.profileField;
  const preferences = profile?.sports.includes(resultSport)
    ? { time: profile.play_time, style: profile.play_style, level: profile.levels[resultSport], sport: resultSport,
      preference: profile.preferences[resultSport],assessments:aa?profile.assessments?.[resultSport]??[]:undefined }
    : null;
  const matches: PlayerCard[] = visibleSearch?.status === "ok" ? visibleSearch.players.filter(player=>!isExpired||!player.anonymous&&player.publicProfile) : [];

  const discipline = !aa&&resultSport === "billiards" ? billiardsDiscipline(preferences?.preference) : null;
  const primaryMatches = discipline
    ? matches.filter(player => !player.anonymous && billiardsDiscipline(player.preference) === discipline)
    : matches;
  const primaryIds = new Set(primaryMatches.map(player => player.id));
  const otherMatches = discipline ? matches.filter(player => !primaryIds.has(player.id)) : [];
  const results = ranked && preferences ? rankVisiblePlayers(primaryMatches, preferences) : primaryMatches;
  const canRank = preferences && primaryMatches.some(player => compatibilityScore(player, preferences) !== null);
  const empty = current && !busy && !isExpired && search?.status === "ok" && matches.length === 0;
  const activeArea = submitted?.area ?? area;
  const nextRadius = activeArea.mode==="radius"?scanRadiiKm.find(value=>value>activeArea.radiusKm):undefined;
  const labelArea = ({ area, areaLabel }: PlayerSearchState) => areaLabel + (area.mode === "radius" ? ` · ${area.radiusKm} km` : "");
  const appliedStyle = styles.find(item => item === submitted?.style);
  const appliedTime = times.find(item => item === submitted?.time);
  const scheduleLabel = submitted?.overlapOnly ? timeDomainVi.filter : appliedTime && copy.times[appliedTime];
  const skillLabel = enduranceSearchLabel(sport) ?? coreVi.level;

  useEffect(() => {
    if (!visibleSearch) return;
    const expire = () => { if (Date.now() >= visibleSearch.expiresAt) setExpired(visibleSearch); };
    const timer = window.setTimeout(() => setExpired(visibleSearch), Math.min(playerResultsTtlMs, Math.max(0, visibleSearch.expiresAt - Date.now())));
    document.addEventListener("visibilitychange", expire);
    return () => {
      window.clearTimeout(timer);
      document.removeEventListener("visibilitychange", expire);
    };
  }, [visibleSearch]);

  return (
    <section id="player-search" aria-busy={busy} className={"player-finder grid min-w-0 gap-3 "+(showMap&&desktop?"has-map":"")}>
      <form ref={formRef} action={action} onReset={event=>event.preventDefault()} onSubmit={event=>{
        if(busy){event.preventDefault();return;}setSubmitted(draft);cueMascot("scout");
        if(location.pathname==="/players"){
          const url=new URL(location.href);
          for(const key of ["search","sport","style","time","level","overlap"])url.searchParams.delete(key);
          if(draft.area.mode==="all"&&!draft.criteria){
            if(draft.sport)url.searchParams.set("sport",draft.sport);
            if(draft.style)url.searchParams.set("style",draft.style);
            if(draft.time)url.searchParams.set("time",draft.time);
            if(draft.level)url.searchParams.set("level",draft.level);
            if(draft.overlapOnly)url.searchParams.set("overlap","1");
          }else{
            url.searchParams.set("search",scope);
          }
          window.history.replaceState(history.state,"",url.pathname+url.search);
          setReturnPath(url.pathname+url.search);
        }
      }} className="sm-finder-form grid gap-2">
        <details className="sm-finder-area sm-surface">
          <summary className="sm-finder-choice"><MapPin size={17} aria-hidden="true"/>{area.mode === "all" ? v3.allAreas : labelArea(draft)}</summary>
          <div ref={regionRef}><RegionPicker onSelect={region=>{
            updateSearch({ area: regionArea(region),areaLabel: [region.label, region.parentLabel].filter(Boolean).join(" · ") });
            const control = regionRef.current?.closest("details");
            if (control) { control.open=false; control.querySelector("summary")?.focus(); }
          }}/></div>
        </details>
        <div className="sm-finder-chips">
          <label className="sm-finder-choice"><span className="sr-only">{copy.sport}</span><select className={field} name="sport" value={sport} onChange={e=>{cueMascotForSport(e.target.value);updateSearch({ sport: e.target.value, criteria: undefined, level: "" });}}>{sports.map(item=><option key={item.id} value={item.id}>{item.name.vi}</option>)}</select></label>
          <label className="sm-finder-choice"><span className="sr-only">{copy.style}</span><select ref={styleRef} className={field} name="style" value={style} onChange={e=>updateSearch({ style: e.target.value })}><option value="">{copy.anyStyle}</option>{styles.map(value=><option key={value} value={value}>{copy.styles[value]}</option>)}</select></label>
          <div ref={criteriaRef} className="min-w-0"><AppliedFilter label={skillLabel} disabled={!sport} onEdit={openCriteria} /></div>
        </div>
        <input type="hidden" name="search_area" value={JSON.stringify(area)}/><input type="hidden" name="criteria" value={criteria?JSON.stringify(criteria):""}/>
        <input type="hidden" name="level" value={level}/><input type="hidden" name="time" value={time}/>
        {aa&&<details ref={scheduleRef} className="sm-finder-area sm-surface"><summary className="sm-finder-choice"><CalendarDays size={17} aria-hidden="true"/>{redesignVi.players.schedule}</summary><AvailabilitySummary schedule={profile?.availability} legacy={profile?copy.times[profile.play_time]:timeDomainVi.unknown}/><label className="flex min-h-11 items-center gap-2 text-sm"><input type="checkbox" checked={overlapOnly} disabled={!profile?.availability} onChange={e=>updateSearch({ overlapOnly: e.target.checked })}/>{timeDomainVi.filter}</label>{overlapOnly&&<input type="hidden" name="overlap_only" value="on"/>}{!profile?.availability&&<Link prefetch={false} className="sm-action-link" href={profileReturn}>{timeDomainVi.edit}</Link>}</details>}
        <div className="flex flex-wrap gap-2"><button type="submit" className="sm-btn-primary" disabled={busy||!sport}><Search size={17} aria-hidden="true"/>{busy?copy.searching:copy.search}</button><MapLauncher open={showMap} blocked={skillOpen} onOpen={button=>showMap&&desktop?closeMap():openMap(button)}/></div>
      </form>
      {submitted&&<div className="discovery-active-chips" role="group" aria-label={discoveryVi.applied}>
        {submitted.area.mode!=="all"&&<AppliedFilter label={labelArea(submitted)} onEdit={()=>{
          const control = regionRef.current?.closest("details");
          if (control) control.open = true;
          regionRef.current?.querySelector("input")?.focus();
        }}
          onRemove={()=>clearApplied({ area: { mode: "all" }, areaLabel: "" })} removeLabel={v3.clearRegion}/>}
        {(submitted.criteria||submitted.level)&&<AppliedFilter label={criteriaSummary(submitted.criteria) || (vi.levels as Record<string,string>)[submitted.level] || coreVi.level}
          disabled={submitted.sport!==sport} onEdit={button=>openCriteria(criteriaRef.current?.querySelector("button") ?? button)}
          onRemove={()=>clearApplied({ criteria: undefined, level: "" })} removeLabel={copy.clearCriteria}/>}
        {appliedStyle&&<AppliedFilter label={copy.styles[appliedStyle]} onEdit={()=>styleRef.current?.focus()}
          onRemove={()=>clearApplied({ style: "" })} removeLabel={copy.clearStyle}/>}
        {scheduleLabel&&<AppliedFilter label={scheduleLabel}
          onEdit={()=>{if(scheduleRef.current){scheduleRef.current.open=true;scheduleRef.current.querySelector("summary")?.focus();}}}
          onRemove={()=>clearApplied({ overlapOnly: false, time: "" })} removeLabel={copy.clearSchedule}/>}
      </div>}
      {skillOpen&&<SearchCriteriaPicker sportId={sport} value={criteria} onApply={next=>{
        updateSearch({ criteria: next, level: "" }, true);setSkillOpen(false);
      }} onCancel={()=>setSkillOpen(false)} returnFocus={opener.current}/>}
      {showMap&&(desktop?<aside className="player-map-panel discovery-map-panel"><header className="flex justify-between gap-2"><h2 className="font-semibold">{v3.floatingMap}</h2><button type="button" className="filter-button" onClick={closeMap}>{aaCopy.close}</button></header><AreaFilter country={country} applied={area.mode==="all"?{mode:"bounds",bounds}:area} appliedLabel={areaLabel} draft={mapDraft} onChange={setMapDraft} canGeocode={false} venues={[]}/><div className="area-apply-bar"><button type="button" className="filter-button" onClick={closeMap}>{aaCopy.cancel}</button><button type="button" className="primary-button" disabled={busy||!mapDraft?.center} onClick={applyMap}>{v3.search}</button></div></aside>:<FilterDialog title={v3.floatingMap} className="area-picker" returnFocus={opener.current} canApply={!busy&&!!mapDraft?.center} onCancel={closeMap} onApply={applyMap}><AreaFilter country={country} applied={area.mode==="all"?{mode:"bounds",bounds}:area} appliedLabel={areaLabel} draft={mapDraft} onChange={setMapDraft} canGeocode={false} venues={[]}/></FilterDialog>)}
      {busy&&<p role="status" className="text-sm">{v3.updating}</p>}{!current&&search&&<p role="status" className="text-sm">{v3.changedSearch}</p>}
      {current && !busy && search && <div role="status" className="text-sm text-slate-700">
        {isExpired&&!matches.length ? copy.resultsExpired : search.status !== "ok" ? search.status==="region_unavailable"?v3.regionUnavailable:copy[search.status] : matches.length ? (resultSport === "billiards" ? copy.billiardsResults : copy.resultsFound) : ""}
      </div>}
      {!search && <EmptyState variant="players" message={uiVi.chooseArea} action={!profile ? <Link prefetch={false} className="sm-btn-soft" href={profileReturn}>{uiVi.setupProfile}</Link> : undefined} />}
      {empty && <EmptyState variant="players" message={copy.empty} action={nextRadius ? <button type="button" className="sm-btn-soft" onClick={() => {if(area.mode==="radius")updateSearch({ area:{...area,radiusKm:nextRadius} }, true);}}>{vi.expand(nextRadius)}</button>
        : hasIntents ? <Link prefetch={false} href={`/intents?sport=${encodeURIComponent(sport)}`} className="filter-button">{coreVi.intents}</Link> : undefined} />}
      {matches.length>0&&<p className="text-xs text-slate-600">{v3.coarseResults}</p>}
      {matches.length > 0 && !canInvite && <p className="text-sm text-slate-600">{aa?profileVi.inviteHelp:copy.inviteHelp} <Link prefetch={false} href={profileReturn} className="font-semibold underline">{sessionVi.completeProfile}</Link></p>}
      {canRank && <div className="grid gap-1 text-sm">
        <label className="flex items-center gap-2 font-semibold">
          <input type="checkbox" checked={ranked} onChange={event => setRanked(event.target.checked)} />
          {copy.rankCompatibility}
        </label>
        {ranked && <p className="text-slate-600">{copy.compatibilityHelp}</p>}
      </div>}
      {matches.length > 0 && resultSport === "billiards" && !discipline && <p className="text-sm text-slate-600">
        {copy.selectDisciplineHelp} <Link prefetch={false} href={profileReturn} className="font-semibold underline">{sessionVi.completeProfile}</Link>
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
      <ul inert={busy||!current||search?.status!=="ok"} className={`grid gap-4 ${showMap ? "sm:grid-cols-2 lg:grid-cols-1" : "sm:grid-cols-2 xl:grid-cols-3"} `+(busy||!current||search?.status!=="ok"?"opacity-60":"")}>
        {players.map((player) => {
          const reasons = ranked && preferences ? compatibilityReasons(player, preferences) : null;
          const avatarSrc = !player.anonymous && player.has_avatar
            ? `/api/players/avatar/${encodeURIComponent(player.id)}/${encodeURIComponent(resultSport)}${player.avatar_tag ? `?v=${encodeURIComponent(player.avatar_tag)}` : ""}`
            : undefined;
          const title = player.anonymous ? copy.anonymous : <span className="flex min-w-0 items-center gap-2.5">
            <PlayerMiniAvatar src={avatarSrc} name={player.alias} size={38} />
            <span className="min-w-0 wrap-anywhere">{player.alias}</span>
          </span>;
          return <ListCard as="li" key={player.id} title={title} className="deferred-card"
            footer={canInvite ? <StartDirectButton key={player.id + resultSport} variant="primary" profile={player.id} sport={resultSport} /> : undefined}>
            {player.anonymous ? (
              <>
                <p className="mt-1 text-sm text-slate-700">{copy.anonymousHelp}</p>
              </>
            ) : <>
              {player.demo && <p className="text-xs text-slate-600">{copy.demo}</p>}
              {player.publicProfile&&<Link prefetch={false} href={`/players/${player.id}`} onNavigate={rememberScroll} className="sm-action-link mt-2"><UserRound size={15} aria-hidden="true"/>{profileVi.view}</Link>}
              {player.assessments?.map((a,index)=><SportFacts key={index} assessment={a}/>)}
              {aa&&<><AvailabilitySummary schedule={player.availability} legacy={copy.times[player.time]}/><p className="mt-2 text-xs text-slate-600">{player.scheduleMatch==="overlap"?timeDomainVi.overlap:player.scheduleMatch==="none"?timeDomainVi.noOverlap:timeDomainVi.unknownOverlap}</p></>}
              <p className="mt-1 text-sm text-slate-700">{copy.matchedArea} · {player.city} · {copy.times[player.time]} · {copy.styles[player.style]}</p>
              <ChipRow items={[player.level ? (vi.levels as Record<string,string>)[player.level] ?? player.level : null, profileField?.options.find(option => option.id === player.preference)?.label.vi]} />
              {reasons && <p className="mt-1 text-xs text-slate-600">{copy.compatibilityScore(reasons.length)}</p>}
              {reasons && reasons.length > 0 && <p className="text-xs text-slate-600">{reasons.map((reason) => copy.compatibilityReasons[reason]).join(" · ")}</p>}
              {player.trust && <p className="mt-2 flex items-center gap-1.5 text-xs text-slate-600"><Award size={14} aria-hidden="true" className="shrink-0 text-emerald-700"/>{coreVi.trust} · {player.trust.score === null ? coreVi.insufficient : player.trust.score + "%"} · {coreVi.trustCounts(player.trust.attended,player.trust.absent)}</p>}
              {player.bio && <p className="mt-2 wrap-anywhere whitespace-pre-wrap text-sm text-slate-700">{player.bio}</p>}
              {player.level && <p className="mt-1 text-xs text-slate-600">{copy.selfReported} · {(vi.levels as Record<string,string>)[player.level] ?? player.level}</p>}
            </>}
            {(canInvite || canReport && !player.anonymous) && <details className="mt-3"><summary className="cursor-pointer text-sm text-slate-600">{uiVi.moreActions}</summary>
              {canInvite && <InviteButton key={resultSport} id={player.id} sport={resultSport} />}
              {canReport && !player.anonymous && <ReportForm kind="profile" id={player.id} />}
            </details>}
          </ListCard>;
        })}
      </ul>
    );
  }
}
