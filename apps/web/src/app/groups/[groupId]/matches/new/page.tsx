import { notFound } from "next/navigation";
import { z } from "zod";
import { PageBackButton } from "@/app/page-back-button";
import { footballMatchVi as copy } from "@/i18n/football-match-vi";
import { groupsVi } from "@/i18n/groups-vi";
import { requireUser } from "@/modules/auth/guard";
import { loadVenuePickerCatalog } from "@/modules/games/creation-service";
import { opponentTarget, teamMatchTeam } from "@/modules/groups/team-match";
import { TeamMatchForm } from "@/modules/groups/team-match-form";
import { teamMatchesEnabled } from "@/modules/groups/service";
import { discoveryCountryCode } from "@/modules/map/country-config";
import { PageContainer, PageHeader } from "@/modules/ui/page";

export default async function ProposeMatchPage({ params, searchParams }: {
  params: Promise<{ groupId: string }>; searchParams: Promise<{ opponent?: string }>;
}) {
  const id = z.uuid().safeParse((await params).groupId);
  const query = await searchParams;
  const intent = z.uuid().safeParse(query.opponent);
  if (!id.success || !(await teamMatchesEnabled())) notFound();
  const { client } = await requireUser(`/groups/${id.data}/matches/new` + (intent.success ? "?opponent=" + intent.data : ""));
  const country = discoveryCountryCode();
  const [group, picker, requestedOpponent] = await Promise.all([
    client.rpc("sportmap_team_match_team_v2", { country, team: id.data }),
    loadVenuePickerCatalog(country),
    intent.success ? client.rpc("sportmap_opponent_target_v2", { country, target_intent: intent.data }) : null,
  ]);
  if (group.error) throw new Error("Unable to load match team.");
  if (!group.data || !picker) notFound();
  const team = teamMatchTeam.parse(group.data);
  if (requestedOpponent?.error) throw new Error("Unable to load opponent post.");
  const opponent = intent.success && requestedOpponent?.data
    ? { ...opponentTarget.parse(requestedOpponent.data), id: intent.data } : undefined;
  return <PageContainer>
    <PageBackButton href={intent.success ? "/groups?opponent=" + intent.data : "/groups"} label={groupsVi.title} />
    <PageHeader title={team.sport === "basketball" ? copy.newBasketball : copy.new} />
    <section className="mt-3 max-w-xl space-y-3">
      <p className="text-sm">{copy.team} · <strong>{team.name}</strong></p>
      {query.opponent && opponent?.sport !== team.sport ? <p role="status">{copy.lostOpponent}</p>
        : <TeamMatchForm sport={team.sport} teamId={id.data} opponent={opponent} zone={team.zone} country={picker.country} requestId={crypto.randomUUID()} />}
    </section>
  </PageContainer>;
}
