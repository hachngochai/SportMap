import { randomUUID } from "node:crypto";
import Link from "next/link";
import { withNavigationSource } from "@/app/navigation";
import { PageBackButton } from "@/app/page-back-button";
import { productVi } from "@/i18n/product-vi";
import { z } from "zod";
import { notFound } from "next/navigation";
import { coreVi as copy } from "@/i18n/core-vi";
import { playersVi } from "@/i18n/players-vi";
import { requireUser } from "@/modules/auth/guard";
import { coreFeaturesEnabled } from "@/config/features";
import { playerCatalog } from "@/modules/players/service";
import { discoveryCountryCode } from "@/modules/map/country-config";
import { IntentForm } from "@/modules/matching/intent-form";
import { updateIntent } from "@/modules/matching/actions";
import { intentDestination, isIntentPurpose, isSwimmingInformation } from "@/modules/matching/destination";
import { swimmingV5Vi } from "@/i18n/swimming-v5-vi";
import { sportGroupsEnabled } from "@/modules/groups/service";
import { groupsVi } from "@/i18n/groups-vi";
import { sessionLocationsEnabled } from "@/config/session-locations";
import { footballMatchIntensity } from "@/modules/groups/football-match";
import { opponentTeams, teamMatchFormats, teamMatchSport } from "@/modules/groups/team-match";
import { footballMatchVi as matchCopy } from "@/i18n/football-match-vi";
import { Clock, Filter, Heart, Sparkles } from "lucide-react";
import { EmptyState } from "@/modules/ui/empty-state";
import { PageContainer, PageHeader } from "@/modules/ui/page";
import { PlayerSections } from "@/modules/players/player-sections";
import { IntentComposer } from "@/modules/matching/intent-composer";
import { MascotCelebration } from "@/modules/ui/mascot-celebration";

type Intent = { id: string; purpose: keyof typeof copy.intentPurposes; sport: string; city: string; description: string; preferred_time: keyof typeof playersVi.times;
  status: keyof typeof copy.states; expires_at: string; time_zone: string; can_extend: boolean; mine: boolean; interested: boolean; interest_count: number; game_id: string | null;
  sport_id?: string; opponent_format?: string | null; opponent_intensity?: keyof typeof matchCopy.intensities | null;
  opponent_ready?: boolean; opponent_unlinked?: boolean };
type Hosted = { game_id: string; title: string; starts_at: string; time_zone: string };
const field = "min-h-11 min-w-0 max-w-full rounded-lg border border-slate-300 bg-white px-3 py-2";
const intentDateFormats = new Map<string, Intl.DateTimeFormat>();
function formatIntentTime(iso: string, timeZone: string) {
  let formatter = intentDateFormats.get(timeZone);
  if (!formatter) {
    formatter = new Intl.DateTimeFormat("vi-VN", { dateStyle: "short", timeStyle: "short", timeZone });
    intentDateFormats.set(timeZone, formatter);
  }
  return formatter.format(new Date(iso));
}

export default async function IntentsPage({ searchParams }: { searchParams: Promise<{ saved?: string; error?: string; city?: string; sport?: string; purpose?: string; mine?: string; before?: string; format?: string; intensity?: string }> }) {
  const params = await searchParams;
  const requested = new URLSearchParams();
  for (const key of ["city", "sport", "purpose", "mine", "before", "format", "intensity"] as const)
    if (typeof params[key] === "string") requested.set(key, params[key]);
  const [{ client }, hasCore, hasGroups, versionedOpponents, catalog] = await Promise.all([
    requireUser(intentDestination("/intents?" + requested)),
    coreFeaturesEnabled(), sportGroupsEnabled(), sessionLocationsEnabled(), playerCatalog(),
  ]);
  if (!hasCore) notFound();
  const city = catalog.cities.find(item => item.id === params.city)?.id ?? "";
  const sport = catalog.sports.find(item => item.id === params.sport)?.id ?? "";
  const purpose = isIntentPurpose(params.purpose) && (versionedOpponents || !isSwimmingInformation(params.purpose)) ? params.purpose : "";
  const showOpponentFilters = versionedOpponents && purpose === "opponent";
  const sportWithTeams = teamMatchSport.safeParse(sport).data;
  const formats = sportWithTeams ? teamMatchFormats(sportWithTeams) : sport ? [] :
    teamMatchSport.options.flatMap(teamMatchFormats).filter((entry, index, items) => items.findIndex(item => item.id === entry.id) === index);
  const format = showOpponentFilters && formats.some(item => item.id === params.format) ? params.format : undefined;
  const intensity = showOpponentFilters ? footballMatchIntensity.safeParse(params.intensity).data : undefined;
  const mineOnly = params.mine === "1";
  const cursor = z.uuid().safeParse(params.before);
  const filters = new URLSearchParams();
  if (city) filters.set("city", city);
  if (sport) filters.set("sport", sport);
  if (purpose) filters.set("purpose", purpose);
  if (mineOnly) filters.set("mine", "1");
  if (format) filters.set("format", format);
  if (intensity) filters.set("intensity", intensity);
  const firstPage = filters.size ? "/intents?" + filters : "/intents";
  const returnFilters = new URLSearchParams(filters);
  if (cursor.success) returnFilters.set("before", cursor.data);
  const returnTo = "/intents" + (returnFilters.size ? "?" + returnFilters : "");
  const criteria = {
    country: discoveryCountryCode(), filter_city: city || null, filter_sport: sport || null,
    mine_only: mineOnly, before_intent: cursor.data ?? null, filter_purpose: purpose || "all",
  };
  const [rows, ownTeams] = await Promise.all([
    versionedOpponents
      ? client.rpc("sportmap_play_intents_page_v3", { ...criteria, filter_format: format ?? null, filter_intensity: intensity ?? null })
      : client.rpc("sportmap_play_intents_page_v2", criteria),
    versionedOpponents && hasGroups ? client.rpc("sportmap_my_opponent_teams_v2", { country: criteria.country }) : null,
  ]);
  if (rows.error) throw new Error("Unable to load play intents.");
  if (ownTeams?.error) throw new Error("Unable to load teams.");
  const teams = ownTeams ? opponentTeams.parse(ownTeams.data) : [];
  const { intents, older } = rows.data as { intents: Intent[]; older: string | null };
  if (older) filters.set("before", older);
  const compatible = new Map(await Promise.all(intents.filter(intent=>intent.mine && intent.status === "open" && intent.purpose === "session").map(async intent=>{
    const result = await client.rpc("sportmap_intent_games", { target_intent:intent.id });
    if (result.error) throw new Error("Unable to load compatible games.");
    return [intent.id, result.data as Hosted[]] as const;
  })));
  return (
    <PageContainer>
      <PageHeader title={copy.intents} action={<IntentComposer key={params.saved??"new"}>
        <IntentForm requestId={randomUUID()} returnTo={returnTo} sports={catalog.sports} cities={catalog.cities} initialSport={sport}
          initialCity={city} initialPurpose={purpose} versionedOpponents={versionedOpponents} teams={teams} />
      </IntentComposer>}/>
      <PlayerSections active="/intents" intents groups={hasGroups}/>
      {purpose === "open-water-info" && <p className="mt-2 text-sm font-semibold">{swimmingV5Vi.guide.waterScope}</p>}
      {params.saved && <><MascotCelebration/><p role="status" className="mt-3 text-sm text-emerald-800">{copy.saved}</p></>}
      {params.error && <p role="alert" className="mt-3 text-sm text-red-800">{copy.failed}</p>}
      <form method="get" className="sm-intent-filters sm-surface mt-4">
        <label className="grid gap-1 text-sm">{showOpponentFilters ? matchCopy.area : copy.city}
          <select name="city" defaultValue={city} className={field}>
            <option value="">{copy.intentAllCities}</option>
            {catalog.cities.map(item => <option key={item.id} value={item.id}>{item.label}</option>)}
          </select>
        </label>
        <label className="grid gap-1 text-sm">{copy.sport}
          <select name="sport" defaultValue={sport} className={field}>
            <option value="">{copy.intentAllSports}</option>
            {catalog.sports.map(item => <option key={item.id} value={item.id}>{item.name.vi}</option>)}
          </select>
        </label>
        <label className="grid gap-1 text-sm">{copy.intentPurpose}
          <select name="purpose" defaultValue={purpose} className={field}>
            <option value="">{copy.intentAllPurposes}</option>
            {Object.entries(copy.intentPurposes).filter(([value]) => versionedOpponents || !isSwimmingInformation(value))
              .map(([value, label]) => <option key={value} value={value}>{label}</option>)}
          </select>
        </label>
        {showOpponentFilters && formats.length > 0 && <>
          <label className="grid gap-1 text-sm">{matchCopy.format}
            <select name="format" className={field} defaultValue={format ?? ""}>
              <option value="">{matchCopy.anyFormat}</option>
              {formats.map(option => <option key={option.id} value={option.id}>{option.label}</option>)}
            </select>
          </label>
          <label className="grid gap-1 text-sm">{matchCopy.intensity}
            <select name="intensity" className={field} defaultValue={intensity ?? ""}>
              <option value="">{matchCopy.anyIntensity}</option>
              {footballMatchIntensity.options.map(option => <option key={option} value={option}>{matchCopy.intensities[option]}</option>)}
            </select>
          </label>
        </>}
        <label className="flex min-h-11 items-center gap-2 text-sm">
          <input name="mine" type="checkbox" value="1" defaultChecked={mineOnly} />{copy.intentMineOnly}
        </label>
        <button className="filter-button"><Filter size={15} aria-hidden="true"/>{copy.intentFilters}</button>
      </form>
      {intents.length === 0 && <div className="mt-5"><EmptyState variant="players" message={filters.size || cursor.success ? copy.noFilteredIntents : copy.noIntents} /></div>}
      <ul className="mt-5 grid gap-4 md:grid-cols-2">
        {intents.map(intent => { const session = intent.purpose === "session"; const opponent = intent.purpose === "opponent";
          const swimmingInformation = isSwimmingInformation(intent.purpose); const games = compatible.get(intent.id) ?? [];
          return <li key={intent.id} className="list-card">
          <p className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-800"><Sparkles size={13} aria-hidden="true"/>{copy.intentPurposes[intent.purpose]}</p>
          <h2 className="mt-1 font-bold">{intent.sport} · {intent.city}</h2>
          <p className="mt-1 text-xs text-slate-600">{opponent && intent.status === "open" ? copy.opponentOpen : copy.states[intent.status]} · {playersVi.times[intent.preferred_time]} · {opponent ? copy.opponentInterestCount(intent.interest_count) : copy.people(intent.interest_count)}</p>
          {intent.mine && <p className="mt-1 text-xs font-semibold text-emerald-800">{copy.mine}</p>}
          {intent.status === "open" && <p className="mt-1 flex items-center gap-1.5 text-xs text-slate-600"><Clock size={13} aria-hidden="true"/>{copy.intentExpires} · <time dateTime={intent.expires_at}>
            {formatIntentTime(intent.expires_at, intent.time_zone)}
          </time></p>}
          {intent.opponent_format && intent.opponent_intensity && <p className="mt-2 text-sm font-semibold">
            {teamMatchFormats(teamMatchSport.safeParse(intent.sport_id).data ?? "football")
              .find(option => option.id === intent.opponent_format)?.label ?? intent.opponent_format} · {matchCopy.intensities[intent.opponent_intensity]}
          </p>}
          <p className="mt-3 wrap-anywhere whitespace-pre-wrap text-sm">{intent.description}</p>
          {intent.game_id && <Link prefetch={false} href={withNavigationSource(`/games/${intent.game_id}`, "intents")} className="primary-button mt-3">{copy.open}</Link>}
          {intent.mine && intent.status === "open" && <details className="mt-3">
            <summary className="cursor-pointer text-sm font-semibold text-emerald-800">{copy.editIntent}</summary>
            <form action={updateIntent} className="mt-2 grid gap-2">
              <input type="hidden" name="returnTo" value={returnTo} /><input type="hidden" name="id" value={intent.id} />
              <label className="grid gap-1 text-sm">{copy.description}
                <textarea name="description" className={field} required maxLength={500} rows={3} defaultValue={intent.description} />
              </label>
              <label className="grid gap-1 text-sm">{copy.time}
                <select name="time" className={field} defaultValue={intent.preferred_time}>
                  {Object.entries(playersVi.times).map(([value,label]) => <option key={value} value={value}>{label}</option>)}
                </select>
              </label>
              <button className="filter-button justify-self-start" name="operation" value="edit">{copy.save}</button>
            </form>
          </details>}
          {intent.can_extend && <form action={updateIntent} className="mt-3">
            <input type="hidden" name="returnTo" value={returnTo} /><input type="hidden" name="id" value={intent.id} />
            <button className="filter-button" name="operation" value="extend">{copy.extendIntent}</button>
          </form>}
          {!session && intent.status === "open" && <p className="mt-2 text-xs text-slate-600">{intent.purpose === "open-water-info" ? swimmingV5Vi.guide.waterScope
            : intent.purpose === "learn-swimming" ? swimmingV5Vi.guide.needsInstruction
            : opponent ? copy.opponentIntentCardHelp : copy.regularIntentCardHelp}</p>}
          {hasGroups && !session && !swimmingInformation && intent.mine && intent.status === "open" && (!opponent || intent.opponent_unlinked !== false) && <Link prefetch={false} href={{
            pathname: "/groups", query: { from_intent: intent.id, kind: opponent ? "team" : "regular", sport: intent.sport_id },
          }} className="sm-action-link mt-2">{groupsVi.linked}</Link>}
          {hasGroups && intent.opponent_ready && <Link prefetch={false} href={{ pathname: "/groups", query: { opponent: intent.id } }}
            className="primary-button mt-2">{matchCopy.openProposal}</Link>}
          {intent.status === "open" && intent.mine && !session && <form action={updateIntent} className="mt-3">
            <input type="hidden" name="returnTo" value={returnTo} /><input type="hidden" name="id" value={intent.id} />
            <button name="operation" value="cancel" className="filter-button">{copy.cancelIntent}</button>
          </form>}
          {intent.status === "open" && (!intent.mine || session) && (intent.mine ? <details className="mt-3">
            <summary className="cursor-pointer text-sm font-semibold text-emerald-800">{copy.convertIntent}</summary>
            <p className="mt-2 text-sm text-slate-600">{copy.conversionHelp}</p>
            <Link prefetch={false} href={"/games/new?from_intent="+intent.id} className="sm-action-link mt-2">{copy.createGame}</Link>
            {games.length === 0 && <p className="mt-3 text-sm text-slate-600">{copy.noCompatibleGames}</p>}
            {games.length > 0 && <form action={updateIntent} className="mt-3 flex flex-wrap gap-2">
              <input type="hidden" name="returnTo" value={returnTo} /><input type="hidden" name="id" value={intent.id} /><input type="hidden" name="operation" value="convert" />
              <label className="grid min-w-0 w-full gap-1 text-sm">{copy.chooseGame}
                <select name="game" className={field}>{games.map(game => <option key={game.game_id} value={game.game_id}>{game.title} · {formatIntentTime(game.starts_at, game.time_zone)}</option>)}</select>
              </label>
              <button className="primary-button self-end">{copy.convertIntent}</button>
            </form>}
            <form action={updateIntent} className="mt-3"><input type="hidden" name="returnTo" value={returnTo} /><input type="hidden" name="id" value={intent.id} /><button name="operation" value="cancel" className="filter-button">{copy.cancelIntent}</button></form>
          </details> : <form action={updateIntent} className="mt-3">
            <input type="hidden" name="returnTo" value={returnTo} /><input type="hidden" name="id" value={intent.id} />
            <button name="operation" value={intent.interested ? "withdraw" : "interest"} className="filter-button"><Heart size={15} aria-hidden="true"/>{intent.interested ? copy.withdrawInterest : opponent ? copy.opponentInterest : copy.interested}</button>
          </form>)}
        </li>; })}
      </ul>
      <div className="mt-4 flex flex-wrap gap-2">
        {cursor.success && <Link prefetch={false} href={firstPage} className="filter-button">{copy.latestIntents}</Link>}
        {older && <Link prefetch={false} href={"/intents?" + filters} className="filter-button">{copy.moreIntents}</Link>}
      </div>
    </PageContainer>
  );
}
