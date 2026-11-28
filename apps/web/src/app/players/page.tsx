import { Check, MessageCircle, Radio, Shield, UserCheck, X } from "lucide-react";
import {PageContainer,PageHeader} from "@/modules/ui/page";
import {aaEnabled} from "@/config/aa";
import {profileVi} from "@/i18n/profile-vi";
import { sessionVi } from "@/i18n/session-vi";
import { EmptyState } from "@/modules/ui/empty-state";
import { AccordionCard } from "@/modules/ui/accordion-card";
import { PlayerSections } from "@/modules/players/player-sections";
import { sportGroupsEnabled } from "@/modules/groups/service";
import { ListCard } from "@/modules/ui/list-card";
import { uiVi } from "@/i18n/ui-vi";
import { PendingButton } from "@/app/pending-button";
import { ownPlayerDetails } from "@/modules/players/own-details";
import Link from "next/link";
import {productVi} from "@/i18n/product-vi";
import { playersVi as copy } from "@/i18n/players-vi";
import { requirePlayers, playerCatalog,playerPageFeatures,loadPlayerPage } from "@/modules/players/service";
import { answerInvite } from "@/modules/players/actions";
import { ReadyRadar } from "@/modules/players/ready-radar";
import { playCellBounds } from "@/modules/players/play-area";
import { Finder } from "@/modules/players/finder";
import type { ProfileDetails } from "@/modules/players/types";
import { playerSearchPath } from "@/modules/auth/destination";
import { directChatVi } from "@/i18n/direct-chat-vi";

export default async function PlayersPage({ searchParams }: { searchParams: Promise<{ profile?: string; error?: string; sport?: string | string[] }> }) {
  const params = await searchParams;
  // Catalog/capabilities are public; begin them alongside the access guard.
  // No authenticated profile/invite read starts until that guard succeeds.
  const [client,catalog,aa,{canReport,hasIntents},hasGroups] = await Promise.all([
    requirePlayers(playerSearchPath(params.sport)),playerCatalog(),aaEnabled(),playerPageFeatures(),sportGroupsEnabled(),
  ]);
  const [snapshot,details] = await Promise.all([loadPlayerPage(client,aa),ownPlayerDetails()]);
  const {profile,invites:rows,area,radar,mode,assessments,availability} = snapshot;
  const playerDetails = details?.data as ProfileDetails | null;

  return (
    <PageContainer className="discovery-page">
      <PageHeader title={copy.title}/>
      <PlayerSections active="/players" intents={hasIntents} groups={hasGroups}/>
      {params.profile === "saved" && <p role="status" className="mt-3 text-sm text-emerald-800">{copy.saved}</p>}
      {(params.error || snapshot.warning) && <p role="alert" className="mt-3 text-sm text-red-800">{copy.failed}</p>}
      <section id="player-search-panel" className="mt-4">
      <Finder {...catalog} aa={aa} initialSport={catalog.sports.find((sport) => sport.id === params.sport)?.id}
        hasIntents={hasIntents} canReport={canReport} profile={profile && {
        city_id: profile.city_id, visible: profile.visible, sports: profile.sports, play_cell: area,
        play_time: profile.play_time, play_style: profile.play_style, levels: playerDetails?.levels ?? {}, preferences: playerDetails?.preferences ?? {},assessments:assessments??undefined,availability,
      }} />
      {radar && profile && <AccordionCard id="ready-radar" icon={<Radio size={18} aria-hidden="true"/>} title={sessionVi.radarOptional} className="mt-5"><ReadyRadar initial={radar}
        sports={catalog.sports.filter(sport => profile.sports.includes(sport.id))} renderedAt={Date.now()} ownArea={playCellBounds(area)} /></AccordionCard>}
      </section>
      <AccordionCard id="player-invites-panel" icon={<UserCheck size={18} aria-hidden="true"/>} title={uiVi.friends} summary={rows.length > 0 ? String(rows.length) : undefined} className="mt-5">
      <section id="player-invites">
        {rows.length === 0 && <EmptyState variant="players" message={uiVi.noFriends} />}
        <ul className="grid gap-3 md:grid-cols-2">
          {rows.map((invite) => <ListCard as="li" key={invite.id} title={invite.alias + " · " + invite.sport}>
            <p className="mt-1 text-sm text-slate-600">{invite.incoming ? copy.inbound : copy.outbound} · {copy.states[invite.state]}</p>
            {invite.state === "accepted" && <Link prefetch={false} className="primary-button mt-2" href={`/players/chat/${invite.id}`}><MessageCircle size={16} aria-hidden="true"/>{copy.chat}</Link>}
            {invite.state === "pending" && invite.has_chat && <Link prefetch={false} className="filter-button mt-2" href={`/players/chat/${invite.id}`}><MessageCircle size={16} aria-hidden="true"/>{directChatVi.request}</Link>}
            {invite.state === "pending" && <form action={answerInvite} className="mt-2 flex flex-wrap gap-2">
              <input type="hidden" name="id" value={invite.id} />
              {invite.incoming ? <>
                <PendingButton className="primary-button" name="answer" value="accepted"><Check size={16} aria-hidden="true"/>{copy.accept}</PendingButton>
                <PendingButton className="filter-button" name="answer" value="declined"><X size={16} aria-hidden="true"/>{copy.decline}</PendingButton>
              </> : <PendingButton className="filter-button" name="answer" value="withdrawn">{copy.withdraw}</PendingButton>}
            </form>}
            {invite.state === "pending" && invite.incoming && <form action={answerInvite} className="mt-3 grid justify-items-start gap-2">
              <input type="hidden" name="id" value={invite.id} />
              <label className="flex items-start gap-2 text-sm">
                <input type="checkbox" name="confirm" className="mt-1" required />{copy.blockInviteConfirm}
              </label>
              <PendingButton className="filter-button" name="answer" value="blocked">{copy.blockInvite}</PendingButton>
            </form>}
          </ListCard>)}
        </ul>
      </section>
      </AccordionCard>
      <AccordionCard icon={<Shield size={18} aria-hidden="true"/>} title={uiVi.privacy} className="mt-4" summary={!profile ? uiVi.privacyMissing : mode ? copy.discoveryModes[mode].label : uiVi.privacyUnknown}>
        <p className="text-sm text-slate-600">{aa?profileVi.discoveryHelp:copy.coarseSearch}</p>
        <Link prefetch={false} href="/account?from=players" className="sm-action-link justify-self-start">{copy.edit}</Link>
      </AccordionCard>
    </PageContainer>
  );
}
