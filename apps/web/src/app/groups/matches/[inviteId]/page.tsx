import { notFound } from "next/navigation";
import { z } from "zod";
import { PageBackButton } from "@/app/page-back-button";
import { footballMatchVi as copy } from "@/i18n/football-match-vi";
import { basketballV5Vi } from "@/i18n/basketball-v5-vi";
import { groupsVi } from "@/i18n/groups-vi";
import { formatCost } from "@/i18n/session-vi";
import { requireUser } from "@/modules/auth/guard";
import { loadVenuePickerCatalog } from "@/modules/games/creation-service";
import { teamMatch, teamMatchFormats, type TeamMatchSport } from "@/modules/groups/team-match";
import { TeamMatchForm, MatchActionForm } from "@/modules/groups/team-match-form";
import { teamMatchesEnabled } from "@/modules/groups/service";
import { discoveryCountryCode } from "@/modules/map/country-config";
import { PageContainer, PageHeader } from "@/modules/ui/page";

function MatchResponse({ id, sport, revision, operation, label }: {
  id: string; sport: TeamMatchSport; revision: number; operation: "accepted" | "declined" | "withdrawn" | "cancelled"; label: string;
}) {
  return <MatchActionForm sport={sport} submit={label} requestId={crypto.randomUUID()}>
    <input type="hidden" name="invite" value={id} />
    <input type="hidden" name="revision" value={revision} />
    <input type="hidden" name="operation" value={operation} />
    {operation === "cancelled" && <label className="flex min-h-11 items-center gap-2 text-sm">
      <input type="checkbox" name="confirm" required />{copy.confirmCancel}
    </label>}
  </MatchActionForm>;
}

export default async function TeamMatchPage({ params, searchParams }: {
  params: Promise<{ inviteId: string }>; searchParams: Promise<{ saved?: string }>;
}) {
  const id = z.uuid().safeParse((await params).inviteId);
  if (!id.success || !(await teamMatchesEnabled())) notFound();
  const { client } = await requireUser("/groups/matches/" + id.data);
  const country = discoveryCountryCode();
  const [result, query] = await Promise.all([client.rpc("sportmap_team_match_v2", { country, invite: id.data }), searchParams]);
  if (result.error) throw new Error("Unable to load match terms.");
  if (!result.data) notFound();
  const match = teamMatch.parse(result.data);
  const picker = match.formsOpen ? await loadVenuePickerCatalog(country, match.terms.venueId ?? undefined) : null;
  const time = new Intl.DateTimeFormat("vi-VN", { dateStyle: "full", timeStyle: "short", timeZone: match.zone });
  const format = teamMatchFormats(match.sport).find(entry => entry.id === match.terms.formatId);
  const reply = { id: id.data, revision: match.revision, sport: match.sport };
  const rules = match.sport === "basketball" ? match.terms.basketball : null;
  return <PageContainer>
    <PageBackButton href="/groups" label={groupsVi.title} />
    <PageHeader title={copy.title} />
    <article className="mt-3 grid max-w-xl gap-3">
      {query.saved === "1" && <p role="status" className="text-sm font-semibold text-emerald-800">{copy.saved}</p>}
      <p className="text-lg font-bold break-words">{match.ownTeam} · {match.opponent}</p>
      <p className="text-sm font-semibold">{groupsVi.inviteStates[match.status]} · {copy.revision(match.revision)}</p>
      <div className="grid gap-2 rounded-lg border border-slate-200 bg-white p-3 text-sm">
        <p><time dateTime={match.startsAt}>{time.format(new Date(match.startsAt))}</time> · {match.terms.duration} phút</p>
        <p>{format?.label ?? match.terms.formatId} · {copy.intensities[match.terms.intensity]}</p>
        {rules && <p>{basketballV5Vi.courts[rules.court]} · {basketballV5Vi.accessOptions[rules.access]} · {
          rules.round.kind === "host" ? basketballV5Vi.endings.host : basketballV5Vi.roundTarget(rules.round.kind, rules.round.value)
        }</p>}
        <p>{match.activeVenue ? [match.venueName, match.venueCity, match.venueAddress].filter(Boolean).join(" · ")
          : match.terms.venueId ? copy.inactiveVenue : copy.noVenue}</p>
        <p>{formatCost(match.terms.fee)}</p>
      </div>
      {match.formsOpen && match.status === "pending" && <div className="grid gap-2">
        {!match.activeVenue || match.terms.fee.cost === "unknown" ? <p>{copy.chooseTerms}</p>
          : match.proposerIsViewer ? <p>{copy.awaiting}</p> : !match.canAccept ? <p>{copy.unavailableToAccept}</p> : null}
        {match.canAccept && <MatchResponse {...reply} operation="accepted" label={groupsVi.accept} />}
      </div>}
      {picker && <details className="border-t border-slate-200 pt-2">
        <summary className="min-h-11 cursor-pointer py-2 font-semibold">{copy.suggestChanges}</summary>
        <TeamMatchForm key={match.revision} sport={match.sport} country={picker.country} zone={match.zone} initialVenue={picker.initialVenue}
          requestId={crypto.randomUUID()} initial={{ ...reply, startsAt: match.localStart, terms: match.terms }} />
      </details>}
      {match.formsOpen && <details className="border-t border-slate-200 pt-2">
        <summary className="min-h-11 cursor-pointer py-2 font-semibold">
          {match.status === "accepted" ? groupsVi.cancelMatch : match.proposerIsViewer ? groupsVi.withdrawInvite : groupsVi.decline}
        </summary>
        {match.status === "accepted" ? <MatchResponse {...reply} operation="cancelled" label={groupsVi.cancelMatch} />
          : match.proposerIsViewer ? <MatchResponse {...reply} operation="withdrawn" label={groupsVi.withdrawInvite} />
          : <MatchResponse {...reply} operation="declined" label={groupsVi.decline} />}
      </details>}
    </article>
  </PageContainer>;
}
