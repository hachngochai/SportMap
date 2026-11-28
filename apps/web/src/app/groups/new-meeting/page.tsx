import { notFound } from "next/navigation";
import { z } from "zod";
import { PageBackButton } from "@/app/page-back-button";
import { sessionLocationsEnabled } from "@/config/session-locations";
import { groupsVi as copy } from "@/i18n/groups-vi";
import { requireUser } from "@/modules/auth/guard";
import { loadCreationCatalog } from "@/modules/games/creation-service";
import { MeetingGroupForm } from "@/modules/groups/meeting-group-form";
import { meetingGroupPath, meetingGroupQuery, meetingGroupSport } from "@/modules/groups/meeting-group";
import { sportGroupsEnabled } from "@/modules/groups/service";
import { PageContainer, PageHeader } from "@/modules/ui/page";

const sourceDraft = z.object({ sport: meetingGroupSport, city: z.string() });

export default async function NewMeetingGroupPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const query = meetingGroupQuery.safeParse(await searchParams);
  if (!query.success) notFound();
  const { client } = await requireUser(meetingGroupPath(query.data));
  if (!await sessionLocationsEnabled() || !await sportGroupsEnabled()) notFound();
  const [catalog, source] = await Promise.all([
    loadCreationCatalog(), query.data.from_intent ? client.rpc("sportmap_intent_draft", { target_intent: query.data.from_intent }) : null,
  ]);
  if (source?.error) throw new Error("Unable to load the group invitation draft.");
  const draft = source ? sourceDraft.safeParse(source.data) : null;
  if (!catalog || draft && (!draft.success || query.data.sport && query.data.sport !== draft.data.sport)) notFound();
  const sports = catalog.sports.flatMap(item => {
    const sport = meetingGroupSport.safeParse(item.id);
    return sport.success ? [{ id: sport.data, label: item.label }] : [];
  });
  if (!sports.length) notFound();
  return <PageContainer className="max-w-3xl">
    <PageBackButton href="/groups" label={copy.title} />
    <PageHeader title={copy.meeting.title} description={copy.meeting.help} />
    <MeetingGroupForm request={crypto.randomUUID()} country={catalog.country} sports={sports} source={query.data.from_intent}
      selected={draft?.data?.sport ?? query.data.sport} city={draft?.data?.city} />
  </PageContainer>;
}
