import { randomUUID } from "node:crypto";
import Link from "next/link";
import { CalendarDays, KeyRound, MapPin, PlusCircle, Users } from "lucide-react";
import { PageContainer, PageHeader } from "@/modules/ui/page";
import { PlayerSections } from "@/modules/players/player-sections";
import { coreFeaturesEnabled } from "@/config/features";
import { notFound, redirect } from "next/navigation";
import { z } from "zod";
import { PageBackButton } from "@/app/page-back-button";
import { coreVi } from "@/i18n/core-vi";
import { groupsVi as copy } from "@/i18n/groups-vi";
import { groupCalendarVi } from "@/i18n/group-calendar-vi";
import { footballMatchVi } from "@/i18n/football-match-vi";
import { groupProfileVi } from "@/i18n/group-profile-vi";
import { sessionLocationsEnabled } from "@/config/session-locations";
import { createAuthClient, getSessionUser } from "@/modules/auth/server";
import { loadPublicVenues } from "@/modules/games/creation-service";
import { updateGroup } from "@/modules/groups/actions";
import { GroupScheduleFields } from "@/modules/groups/group-schedule-fields";
import { meetingGroupPath, meetingGroupSport } from "@/modules/groups/meeting-group";
import { sportGroupsEnabled, type SportGroup } from "@/modules/groups/service";
import { opponentTarget, teamMatchSport } from "@/modules/groups/team-match";
import { discoveryCountryCode } from "@/modules/map/country-config";
import { playerCatalog } from "@/modules/players/service";

const field = "w-full min-w-0 min-h-11 rounded-lg border border-slate-300 bg-white px-3 py-2";
const groupDateFormats = new Map<string, Intl.DateTimeFormat>();
function groupDateFormat(timeZone: string) {
  let formatter = groupDateFormats.get(timeZone);
  if (!formatter) {
    formatter = new Intl.DateTimeFormat("vi-VN", { dateStyle: "medium", timeStyle: "short", timeZone });
    groupDateFormats.set(timeZone, formatter);
  }
  return formatter;
}

function GroupButton({ operation, group, item, label, revision, occurrenceVersion }: {
  operation: string; group?: string; item?: string; label: string; revision?: number | null; occurrenceVersion?: number;
}) {
  return <form action={updateGroup}>
    {group && <input type="hidden" name="group" value={group} />}
    {item && <input type="hidden" name="item" value={item} />}
    {revision != null && <input type="hidden" name="revision" value={revision} />}
    {occurrenceVersion !== undefined && <input type="hidden" name="occurrence_version" value={occurrenceVersion} />}
    <button name="operation" value={operation} className="filter-button">{label}</button>
  </form>;
}

function GroupCard({ group, canSchedule, publicationEnabled }: { group: SportGroup; canSchedule: boolean; publicationEnabled: boolean }) {
  const format = groupDateFormat(group.zone);
  const occurrences = group.occurrences ?? [];
  const invites = group.teamInvites ?? [];
  const versionedMatch = publicationEnabled && teamMatchSport.safeParse(group.sportId).success;
  const canPublish = publicationEnabled && group.mine;
  const canView = group.mine || group.approved;
  const calendarEnabled = publicationEnabled && canView && group.venue && group.weekday !== null;
  return <section id={group.kind==="team"?"team-"+group.id:undefined} className="list-card scroll-mt-24">
    <p className="inline-flex items-center gap-1.5 text-xs font-bold text-emerald-800"><Users size={14} aria-hidden="true"/>{copy.kinds[group.kind]} · {group.mine ? copy.owned : group.approved ? copy.member : copy.pending}</p>
    <h2 className="mt-1 text-xl font-bold wrap-anywhere">{group.name}</h2>
    <p className="mt-1 flex items-center gap-1.5 text-sm text-slate-700"><MapPin size={14} aria-hidden="true" className="shrink-0 text-emerald-700"/><span>{group.sport}{group.venue && ` · ${group.venue}`}</span></p>
    {canView && <div className="mt-2 flex flex-wrap gap-2">
      <Link prefetch={false} className="sm-action-link" href={`/groups/${group.id}`}>{groupProfileVi.title}</Link>
      {calendarEnabled && <Link className="sm-action-link min-h-11" prefetch={false} href={`/groups/${group.id}#calendar`}><CalendarDays size={15} aria-hidden="true"/>{groupCalendarVi.heading}</Link>}
    </div>}
    {canView && group.venue && group.weekday !== null && <div className="mt-4 border-t border-slate-200 pt-3">
      <h3 className="font-bold">{copy.upcoming}</h3>
      {!calendarEnabled && <p className="mt-1 text-sm">{copy.weekdays[group.weekday - 1]} · {group.time}</p>}
      {occurrences.length === 0 && <p className="mt-1 text-sm text-slate-600">{copy.noUpcoming}</p>}
      <ul className="my-2 grid gap-2">
        {occurrences.map(item => <li key={item.id} className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-slate-50 p-2">
          <p className="text-sm"><time dateTime={item.startsAt}>{format.format(new Date(item.startsAt))}</time> · {item.cancelled ? copy.cancelled : `${item.count}/${item.capacity??group.capacity} suất`}</p>
          {!item.cancelled && <div className="flex flex-wrap gap-2">
            {item.gameId && <Link prefetch={false} className="sm-action-link" href={"/games/" + item.gameId}>{copy.occurrenceGame}</Link>}
            {item.typed && item.gameId ? !group.mine && (item.needsReconfirmation
              ? <Link prefetch={false} className="filter-button" href={`/games/${item.gameId}/join?group=reconfirm`}>{copy.reconfirmOccurrence}</Link>
              : item.mine
                ? <GroupButton operation="withdraw_seat" item={item.id} revision={item.revision} occurrenceVersion={item.editVersion} label={copy.withdrawSeat} />
                : <Link prefetch={false} className="filter-button" href={`/games/${item.gameId}/join`}>{copy.requestPlace}</Link>)
              : <GroupButton operation={item.mine ? "withdraw_seat" : "attend"} item={item.id} revision={item.revision}
                occurrenceVersion={calendarEnabled ? item.editVersion : undefined}
                label={item.needsReconfirmation ? copy.reconfirmOccurrence : item.mine ? copy.withdrawSeat : copy.attend} />}
            {canPublish && !item.gameId && <Link prefetch={false} className="filter-button" href={`/games/new?occurrence=${item.id}`}>{copy.publishOccurrence}</Link>}
            {canSchedule && !calendarEnabled && <GroupButton operation="cancel_occurrence" group={group.id} item={item.id} label={copy.cancelOccurrence} />}
          </div>}
        </li>)}
      </ul>
      {canSchedule && <GroupButton operation="generate" group={group.id} label={calendarEnabled ? groupCalendarVi.generate : copy.generate} />}
    </div>}
    {group.mine ? <details className="mt-4 border-t border-slate-200 pt-3">
      <summary className="cursor-pointer font-bold">{copy.roster}</summary>
      <p className="mt-2 text-sm">{copy.joinCode} <code className="wrap-anywhere">{group.joinCode}</code></p>
      {group.teamCode && <p className="mt-2 text-sm">{copy.teamCode} <code className="wrap-anywhere">{group.teamCode}</code></p>}
      <p className="my-2 text-xs text-slate-600">{copy.rotateHelp}</p>
      <GroupButton operation="rotate" group={group.id} label={copy.rotate} />
      {!group.members && <p className="mt-2 text-sm text-slate-600">{copy.emptyRoster}</p>}
      <ul className="mt-2 grid gap-2">
        {group.members?.map(member => <li key={member.id} className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-slate-50 p-2">
          <p className="text-sm wrap-anywhere">{member.alias} · {member.approved ? copy.member : copy.pending}</p>
          <div className="flex flex-wrap gap-2">
            {!member.approved && <GroupButton operation="approve" group={group.id} item={member.id} label={copy.approve} />}
            <GroupButton operation="remove" group={group.id} item={member.id} label={copy.remove} />
          </div>
        </li>)}
      </ul>
    </details> : <div className="mt-4"><GroupButton operation="leave" group={group.id} label={copy.leave} /></div>}
    {group.teamCode && <details className="mt-4 border-t border-slate-200 pt-3">
      <summary className="cursor-pointer font-bold">{copy.invite}</summary>
      {versionedMatch ? <Link prefetch={false} href={`/groups/${group.id}/matches/new`} className="filter-button mt-2">
        {group.sportId === "basketball" ? footballMatchVi.newBasketball : footballMatchVi.new}
      </Link> : <>
      <p className="mt-2 text-sm text-slate-700">{copy.teamHelp}</p>
      <form action={updateGroup} className="mt-2 grid gap-2">
        <input type="hidden" name="request" value={randomUUID()} />
        <input type="hidden" name="group" value={group.id} />
        <label className="grid gap-1 text-sm">{copy.otherTeamCode}<input name="code" className={field} required maxLength={36} autoComplete="off" /></label>
        <label className="grid gap-1 text-sm">{copy.matchTime}<input type="datetime-local" name="start" className={field} required /></label>
        <button className="primary-button justify-self-start" name="operation" value="invite">{copy.invite}</button>
      </form>
      </>}
      <ul className="mt-3 grid gap-2">
        {invites.map(invite => <li key={invite.id} className="rounded-lg bg-slate-50 p-2">
          <p className="text-sm wrap-anywhere">{invite.name} · {invite.incoming ? copy.incoming : copy.outgoing} · {copy.inviteStates[invite.status]}</p>
          <time className="text-sm" dateTime={invite.startsAt}>{format.format(new Date(invite.startsAt))}</time>
          {invite.revision != null ? (versionedMatch && <Link prefetch={false} className="sm-action-link mt-2"
            href={`/groups/matches/${invite.id}`}>{footballMatchVi.view}</Link>) : <div className="mt-2 flex flex-wrap gap-2">
            {invite.status === "pending" && (invite.incoming ? <>
              <GroupButton operation="accepted" item={invite.id} label={copy.accept} />
              <GroupButton operation="declined" item={invite.id} label={copy.decline} />
            </> : <GroupButton operation="withdrawn" item={invite.id} label={copy.withdrawInvite} />)}
            {invite.status === "accepted" && <GroupButton operation="cancelled" item={invite.id} label={copy.cancelMatch} />}
          </div>}
        </li>)}
      </ul>
    </details>}
  </section>;
}

export default async function GroupsPage({ searchParams }: {
  searchParams: Promise<{ from_intent?: string; kind?: string; result?: string; sport?: string; opponent?: string }>;
}) {
  const country = discoveryCountryCode();
  const [params, groupsEnabled, publicationEnabled, hasIntents, client, user] = await Promise.all([
    searchParams, sportGroupsEnabled(), sessionLocationsEnabled(), coreFeaturesEnabled(),
    createAuthClient(), getSessionUser(),
  ]);
  if (!groupsEnabled || !client) notFound();
  const requestedSport = z.string().regex(/^[a-z0-9-]{1,80}$/).safeParse(params.sport).data;
  const targetIntent = z.uuid().safeParse(params.opponent).data;
  if (!user) {
    const next = targetIntent ? "/groups?opponent=" + targetIntent
      : requestedSport ? "/groups?sport=" + requestedSport + (params.kind==="team"?"&kind=team":"") : "/groups";
    redirect("/login?next=" + encodeURIComponent(next));
  }
  const [listing, { sports }, venues, roles, target] = await Promise.all([
    client.rpc("sportmap_my_sport_groups", { country }),
    playerCatalog(),
    loadPublicVenues(country),
    client.rpc("sportmap_group_schedule_roles", { country }),
    targetIntent && publicationEnabled
      ? client.rpc("sportmap_opponent_target_v2", { country, target_intent: targetIntent }) : null,
  ]);
  if (listing.error || roles.error) throw new Error("Unable to load sport groups.");
  if (target?.error) throw new Error("Unable to load opponent post.");
  const opponent = target?.data ? opponentTarget.parse(target.data) : null;
  const source = z.uuid().safeParse(params.from_intent).data ?? "";
  const sport = sports.find(item => item.id === (opponent?.sport ?? requestedSport));
  const eligibleVenues = sport ? venues.filter(venue => venue.sportIds.includes(sport.id)) : venues;
  const result = z.enum(["saved", "invalid", "unavailable", "limited", "full", "stale"]).safeParse(params.result).data;
  const groups = listing.data as SportGroup[];
  const schedulers = new Set(roles.data as string[]);
  const teams = opponent ? groups.filter(group => group.mine && group.kind === "team" && group.sportId === opponent.sport) : [];
  const teamCreation = params.kind === "team" || !!opponent;
  const outsideSport = meetingGroupSport.safeParse(sport?.id);
  const canMeetOutside = publicationEnabled && !teamCreation && (!sport || outsideSport.success);
  return <PageContainer>
    <PageHeader title={copy.title}/>
    <PlayerSections active="/groups" groups intents={hasIntents}/>
    {result && <p role={result === "saved" ? "status" : "alert"} className="mt-3 text-sm font-semibold">{copy[result]}</p>}
    {params.opponent && <section className="mt-4 grid gap-2 rounded-lg border border-slate-200 bg-white p-3">
      {opponent ? <>
        <h2 className="font-bold">{footballMatchVi.chooseOwnTeam}</h2>
        <p className="text-sm">{footballMatchVi.opposingTeam} · {opponent.name}</p>
        {teams.length ? <ul className="grid gap-2">{teams.map(team => <li key={team.id}>
          <Link prefetch={false} className="filter-button" href={{ pathname: `/groups/${team.id}/matches/new`, query: { opponent: targetIntent } }}>
            {team.name}
          </Link>
        </li>)}</ul> : <p>{footballMatchVi.needOwnTeam}</p>}
      </> : <p role="status">{footballMatchVi.lostOpponent}</p>}
    </section>}
    <details open={source || sport && teams.length === 0 ? true : undefined} className="sm-surface mt-5">
      <summary className="inline-flex cursor-pointer items-center gap-2 font-bold"><PlusCircle size={18} aria-hidden="true" className="text-emerald-700"/>{source ? copy.linked : copy.create}</summary>
      {source && <p className="mt-2 text-sm text-slate-600">{copy.sourceHelp}</p>}
      {canMeetOutside && <Link prefetch={false} className="filter-button mt-3" href={meetingGroupPath({
        sport: outsideSport.data, from_intent: source || undefined,
      })}>{copy.meeting.title}</Link>}
      {eligibleVenues.length === 0 ? <div className="mt-3 grid gap-2">
        <p role="status" className="text-sm">{copy.noVenueForSport}</p>
        <div className="flex flex-wrap gap-2">
          <Link prefetch={false} href="/venues/propose" className="filter-button">{copy.proposeVenue}</Link>
          {sport && <Link prefetch={false} href="/groups" className="filter-button">{copy.chooseAnotherSport}</Link>}
        </div>
      </div> : <form action={updateGroup} className="mt-3 grid gap-3">
        <input type="hidden" name="request" value={randomUUID()} />
        <input type="hidden" name="source" value={source} />
        {opponent && <input type="hidden" name="opponent" value={targetIntent} />}
        <label className="grid gap-1 text-sm">{copy.name}<input name="name" className={field} required minLength={2} maxLength={48} /></label>
        <label className="grid gap-1 text-sm">{copy.kind}<select name="kind" defaultValue={teamCreation ? "team" : "regular"} className={field}>{Object.entries(copy.kinds).map(([key, name]) => <option key={key} value={key}>{name}</option>)}</select></label>
        {sport ? <div className="flex flex-wrap items-center gap-2 text-sm">
          <input type="hidden" name="sport" value={sport.id} />
          <span>{sport.name.vi}</span><Link prefetch={false} href="/groups" className="sm-action-link">{copy.chooseAnotherSport}</Link>
        </div> : <label className="grid gap-1 text-sm">{copy.sport}<select name="sport" className={field}>{sports.map(sport => <option key={sport.id} value={sport.id}>{sport.name.vi}</option>)}</select></label>}
        <label className="grid gap-1 text-sm">{copy.venue}<select name="venue" className={field}>{eligibleVenues.map(venue => <option key={venue.id} value={venue.id}>{venue.label}</option>)}</select></label>
        <GroupScheduleFields />
        <button name="operation" value="create" className="primary-button justify-self-start">{copy.create}</button>
      </form>}
    </details>
    <details className="sm-surface mt-3">
      <summary className="inline-flex cursor-pointer items-center gap-2 font-bold"><KeyRound size={18} aria-hidden="true" className="text-emerald-700"/>{copy.join}</summary>
      <form action={updateGroup} className="mt-3 grid gap-3">
        <label className="grid gap-1 text-sm">{copy.joinCode}<input name="code" className={field} required maxLength={36} autoComplete="off" /></label>
        <label className="grid gap-1 text-sm">{copy.alias}<input name="alias" className={field} required minLength={2} maxLength={32} /></label>
        <button name="operation" value="join" className="primary-button justify-self-start">{copy.send}</button>
      </form>
    </details>
    <div className="mt-5 grid gap-4 md:grid-cols-2">{groups.map(group => <GroupCard key={group.id} group={group} canSchedule={group.mine || schedulers.has(group.id)} publicationEnabled={publicationEnabled} />)}</div>
  </PageContainer>;
}
