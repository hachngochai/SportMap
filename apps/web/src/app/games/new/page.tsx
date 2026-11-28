import {z} from "zod";
import {sessionVi} from "@/i18n/session-vi";
import { notFound, redirect } from "next/navigation";
import { connection } from "next/server";
import { vi } from "@/i18n/vi";
import { participationVi } from "@/i18n/participation-vi";
import { createAuthClient, getSessionUser } from "@/modules/auth/server";
import { CreationForm } from "@/modules/games/creation-form";
import { loadCreationCatalog } from "@/modules/games/creation-service";
import { PageBackButton } from "@/app/page-back-button";
import { productVi } from "@/i18n/product-vi";
import {aaEnabled} from "@/config/aa";
import {coreFeaturesEnabled} from "@/config/features";
import {sportGroupsEnabled} from "@/modules/groups/service";
import {groupPublication} from "@/modules/groups/publication";
import {groupCalendarVi} from "@/i18n/group-calendar-vi";
import {discoveryCountryCode} from "@/modules/map/country-config";
import {sessionLocationsEnabled} from "@/config/session-locations";
import {PageContainer,PageHeader} from "@/modules/ui/page";
import Link from "next/link";
import { readSessionTemplate } from "@/modules/games/session-template";
import { templateGameId, templateId } from "@/modules/games/session-template-path";
import { sessionTemplateVi } from "@/i18n/session-template-vi";
import { creationArea } from "@/modules/games/creation-area";

export default async function NewGamePage({searchParams}:{searchParams:Promise<{
  from_intent?:string;venue?:string;occurrence?:string;copy?:string;template?:string;sport?:string;city?:string;
}>}) {
  await connection();
  const client = await createAuthClient();
  if (!client) notFound();
  const params=await searchParams;
  const source=z.uuid().safeParse(params.from_intent);
  const occurrence=z.uuid().safeParse(params.occurrence);
  if (params.occurrence !== undefined && (!occurrence.success || source.success)) notFound();
  const copy = templateGameId.safeParse(params.copy);
  const favorite = templateId.safeParse(params.template);
  const templateRequested = params.copy !== undefined || params.template !== undefined;
  if (templateRequested && (copy.success === favorite.success || params.from_intent !== undefined
    || params.occurrence !== undefined || params.venue !== undefined
    || (params.copy !== undefined && !copy.success) || (params.template !== undefined && !favorite.success))) notFound();
  const areaRequested = params.sport !== undefined || params.city !== undefined;
  const area = creationArea.safeParse({ sport: params.sport, city: params.city });
  if (areaRequested && (!area.success || templateRequested || occurrence.success || source.success || params.venue !== undefined)) notFound();
  const user = await getSessionUser();
  const creationContext=new URLSearchParams();if(source.success)creationContext.set("from_intent",source.data);
  if (occurrence.success) creationContext.set("occurrence", occurrence.data);
  if(!occurrence.success&&typeof params.venue==="string"&&/^[a-zA-Z0-9:._-]{1,160}$/.test(params.venue))creationContext.set("venue",params.venue);
  if (copy.success) creationContext.set("copy", copy.data);
  if (favorite.success) creationContext.set("template", favorite.data);
  if (area.data?.sport) creationContext.set("sport", area.data.sport);
  if (area.data?.city) creationContext.set("city", area.data.city);
  if (!user) redirect("/login?next="+encodeURIComponent("/games/new"+(creationContext.size?"?"+creationContext.toString():"")));
  const requestedVenue = typeof params.venue==="string"&&params.venue.length<=160 ? params.venue : undefined;
  const [aa, locations, standardCatalog, draftResult] = await Promise.all([
    aaEnabled(), sessionLocationsEnabled(),
    occurrence.success || templateRequested ? null : loadCreationCatalog(requestedVenue),
    source.success ? client.rpc("sportmap_intent_draft", {target_intent: source.data}) : null,
  ]);
  const [opponents,groups] = aa&&locations
    ? await Promise.all([coreFeaturesEnabled(), sportGroupsEnabled()]) : [false,false];
  if (occurrence.success && !groups) notFound();
  if ((templateRequested || areaRequested) && !(aa && locations)) notFound();
  const target_country = discoveryCountryCode();
  const [publicationResult, templateResult] = await Promise.all([
    occurrence.success ? client.rpc("sportmap_group_publication", { target_country, occurrence: occurrence.data }) : null,
    templateRequested ? client.rpc("sportmap_session_template", { target_country, source_game: copy.data ?? null, template_id: favorite.data ?? null }) : null,
  ]);
  if (publicationResult?.error) throw new Error("Unable to load group occurrence.");
  if (templateResult?.error) throw new Error("Unable to load session template.");
  const template = templateResult?.data ? readSessionTemplate(templateResult.data) : null;
  if (templateRequested && !template) notFound();
  const publication = publicationResult?.data ? groupPublication.parse(publicationResult.data) : null;
  if (occurrence.success && !publication) notFound();
  if (publication?.gameId) redirect("/games/" + publication.gameId);
  const publicationVenue = publication?.location.kind === "catalog" ? publication.location.venueId : undefined;
  const templateVenue = template?.location?.kind === "catalog" ? template.location.venueId : undefined;
  const catalog = publication || template ? await loadCreationCatalog(publicationVenue ?? templateVenue) : standardCatalog;
  if (!catalog || publicationVenue && catalog.initialVenue?.id !== publicationVenue) notFound();
  const initialSport = catalog.sports.find(sport => sport.id===area.data?.sport)?.id;
  const initialCity = catalog.country.anchors.find(city => city.id===area.data?.city)?.id;
  if ((area.data?.sport && !initialSport) || (area.data?.city && !initialCity)) notFound();
  if(draftResult?.error)throw new Error("Unable to load owned intent draft.");
  const draft=draftResult?.data as {id:string;sport:string;city:string;description:string}|null;
  if(source.success&&!draft)notFound();
  const back = publication ? { href: "/groups/" + publication.groupId + "#calendar", label: groupCalendarVi.heading }
    : template ? { href: "/games/templates", label: sessionTemplateVi.library }
    : draft ? { href: "/intents", label: productVi.sections.intents } : { href: "/", label: vi.section };
  return (
    <PageContainer>
      <PageBackButton href={back.href} label={back.label} formId="creation-form" />
      <PageHeader title={publication ? groupCalendarVi.publicationHeading : draft ? sessionVi.intentReady : participationVi.create.heading}
        description={publication ? groupCalendarVi.publicationHelp : template ? sessionTemplateVi.draft : participationVi.create.hint}
        action={aa && locations && !publication && !draft && !template
          ? <Link prefetch={false} href="/games/templates" className="filter-button">{sessionTemplateVi.library}</Link> : undefined}/>
      <div className="max-w-3xl"><CreationForm key={creationContext.toString()}
        draft={draft??undefined} publication={publication??undefined} template={template??undefined} catalog={catalog}
        initialSport={initialSport} initialCity={initialCity}
        requestId={crypto.randomUUID()} aa={aa} sessionLocations={aa&&locations} opponents={opponents} groups={groups} /></div>
    </PageContainer>
  );
}
