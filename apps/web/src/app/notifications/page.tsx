import { Bell, BellRing, CheckCheck, Clock, ExternalLink, MessageCircle } from "lucide-react";
import {PageContainer,PageHeader} from "@/modules/ui/page";
import { ListCard } from "@/modules/ui/list-card";
import { SectionTabs } from "@/modules/ui/section-tabs";
import { EmptyState, ExploreEmptyAction } from "@/modules/ui/empty-state";
import { OfferClock, OfferCountdown } from "@/modules/games/offer-countdown";
import { PendingButton } from "@/app/pending-button";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { ConversationList, type Conversation } from "@/modules/chat/conversation-list";
import { coreVi } from "@/i18n/core-vi";
import { NoticeHistory } from "@/modules/notifications/history-navigation";
import { noticeCursor, noticePagePath, type NoticePage } from "@/modules/notifications/pagination";
import { readNotification } from "@/modules/notifications/core-actions";
import { notificationVi as copy } from "@/i18n/notification-vi";
import { vi } from "@/i18n/vi";
import { createAuthClient, getSessionUser } from "@/modules/auth/server";
import { markGameNoticeRead } from "@/modules/notifications/actions";
import { inboxEnabled, loadInboxOfferTargets, loadInboxPage, type GameNotice } from "@/modules/notifications/service";
import { activeOfferTargets, slotAnchor, type WaitlistOffer } from "@/modules/notifications/offer-targets";
import type { PairRequest } from "@/modules/games/pair-requests";
import { participationVi } from "@/i18n/participation-vi";
import { withNavigationSource } from "@/app/navigation";
import {LiveRouteRefresh} from "@/modules/live/provider";
import {v6Capabilities} from "@/config/v6";
import {feedbackVi} from "@/i18n/feedback-vi";
import {redesignVi} from "@/i18n/redesign-vi";

const priorityKinds = new Set(["SlotRequested", "WaitlistOffered", "GameRescheduled"]);
const noticeDateFormats = new Map<string, Intl.DateTimeFormat>();
function noticeDateFormat(timeZone: string) {
  let formatter = noticeDateFormats.get(timeZone);
  if (!formatter) {
    formatter = new Intl.DateTimeFormat("vi-VN", { dateStyle: "short", timeStyle: "short", timeZone });
    noticeDateFormats.set(timeZone, formatter);
  }
  return formatter;
}
type UpdateNotice = { id: string; kind: keyof typeof coreVi.noticeKinds; target_path: string; is_read: boolean };
type Parameters = { update?: string; game_before?: string | string[]; update_before?: string | string[] };

export default async function NotificationsPage({ searchParams }: { searchParams: Promise<Parameters> }) {
  const query = await searchParams;
  const cursors = { game: noticeCursor(query.game_before), update: noticeCursor(query.update_before) };
  if ((query.game_before !== undefined && cursors.game === null)
    || (query.update_before !== undefined && cursors.update === null)) notFound();
  const client = await createAuthClient();
  if (!client) notFound();
  const [user, hasInbox, capability] = await Promise.all([getSessionUser(), inboxEnabled(), v6Capabilities()]);
  if (!user) redirect("/login?next=" + encodeURIComponent(noticePagePath(cursors)));
  if (!hasInbox) notFound();

  type InboxSnapshot = {
    gamePage: NoticePage<GameNotice> | null;
    updates: NoticePage<UpdateNotice> | null;
    conversations: Conversation[] | null;
    feedback: string | null;
    waitlistOffers: WaitlistOffer[] | null;
    waitlistPairs: PairRequest[] | null;
  };
  let gamePage: NoticePage<GameNotice> | null = null;
  let updatePage: NoticePage<UpdateNotice> | null = null;
  let conversationList: Conversation[] | null = null;
  let feedbackId: string | null = null;
  let offers: Awaited<ReturnType<typeof loadInboxOfferTargets>> = null;
  const snapshot = await client.rpc<InboxSnapshot | null>("sportmap_my_inbox_snapshot", {
    before_event: cursors.game,
    before_notice: cursors.update,
    include_feedback: capability.feedback,
  });
  if (!snapshot.error && snapshot.data) {
    gamePage = snapshot.data.gamePage ?? null;
    updatePage = snapshot.data.updates ?? null;
    conversationList = Array.isArray(snapshot.data.conversations) ? snapshot.data.conversations : null;
    feedbackId = typeof snapshot.data.feedback === "string" ? snapshot.data.feedback : null;
    if ((gamePage?.items ?? []).some((notice) => notice.kind === "WaitlistOffered")
      && Array.isArray(snapshot.data.waitlistOffers) && Array.isArray(snapshot.data.waitlistPairs)) {
      offers = activeOfferTargets(snapshot.data.waitlistOffers, snapshot.data.waitlistPairs, Date.now());
    }
  } else if (snapshot.error?.code === "PGRST202") {
    const [loadedGamePage, updates, conversations, feedback] = await Promise.all([
      loadInboxPage(client, cursors.game),
      client.rpc("sportmap_notifications_page", { before_notice: cursors.update }),
      client.rpc("sportmap_my_conversations"),
      capability.feedback ? client.rpc("sportmap_v6_latest_feedback_update") : null,
    ]);
    gamePage = loadedGamePage;
    updatePage = updates.error ? null : updates.data as NoticePage<UpdateNotice>;
    conversationList = conversations.error ? null : conversations.data as Conversation[];
    feedbackId = typeof feedback?.data === "string" ? feedback.data : null;
    if ((gamePage?.items ?? []).some((notice) => notice.kind === "WaitlistOffered")) {
      offers = await loadInboxOfferTargets(client);
    }
  }
  const notices = gamePage?.items ?? [];
  const newNotices = updatePage?.items ?? [];
  const priority = notices.filter(notice => !notice.is_read && priorityKinds.has(notice.kind));
  const information = notices.filter(notice => notice.is_read || !priorityKinds.has(notice.kind));

  return (
    <OfferClock serverNow={Date.now()}><PageContainer>
      <PageHeader title={copy.heading}/>
      <LiveRouteRefresh/>
      {feedbackId&&<Link href={"/feedback?ticket="+encodeURIComponent(feedbackId)}
        prefetch={false} className="filter-button mb-3">{feedbackVi.history}</Link>}
      {query.update === "failed" && <p role="alert" className="mt-3 text-sm text-red-800">{copy.markFailed}</p>}
      <SectionTabs label={copy.heading} initial={cursors.game || cursors.update ? "inbox-notifications" : undefined} panels={[
        {id:"inbox-conversations",label:redesignVi.inbox.messages,icon:<MessageCircle size={16} aria-hidden="true"/>,content:<ConversationList conversations={conversationList} />},
        {id:"inbox-notifications",label:redesignVi.inbox.notifications,icon:<Bell size={16} aria-hidden="true"/>,badge:notices.filter(notice=>!notice.is_read).length+newNotices.filter(notice=>!notice.is_read).length,content:<>
      {priority.length > 0 && <section className="mt-4" aria-labelledby="notice-priority">
        <h2 id="notice-priority" className="flex items-center gap-2 text-base font-bold"><BellRing size={17} aria-hidden="true" className="text-amber-700"/>{copy.actionHeading}</h2>
        {renderGameNotices(priority, offers)}
      </section>}
      <section id="inbox-updates" className="mt-3" aria-label={coreVi.newNotices}>
        {!updatePage ? <p role="alert" className="mt-3">{copy.failed}</p> : <>
          {cursors.update && newNotices.length === 0 && <EmptyState variant="inbox" message={copy.historyEmpty} />}
          <ul className="mt-3 grid gap-3 md:grid-cols-2">{newNotices.map(notice => <ListCard as="li" key={notice.id} title={coreVi.noticeKinds[notice.kind]}>
            {!notice.is_read && <span className="sm-unread-note">{copy.unread}</span>}
            <div className="mt-3 flex flex-wrap items-center gap-3">
              <Link href={notice.target_path} prefetch={false} className="sm-action-link"><ExternalLink size={15} aria-hidden="true"/>{coreVi.open}</Link>
              {!notice.is_read && <form action={readNotification}><input type="hidden" name="noticeId" value={notice.id} /><PendingButton className="filter-button"><CheckCheck size={15} aria-hidden="true"/>{coreVi.markRead}</PendingButton></form>}
            </div>
          </ListCard>)}</ul>
        </>}
        <NoticeHistory stream="update" older={updatePage?.older ?? null} cursors={cursors} />
      </section>
      <section id="inbox-information" className="mt-3" aria-label={copy.informationHeading}>
        {!gamePage ? <p role="alert" className="mt-3">{copy.failed}</p> : <>
          {notices.length === 0 && (cursors.game || newNotices.length===0&&!cursors.update) &&
            <EmptyState variant="inbox" message={cursors.game ? copy.historyEmpty : copy.empty} action={<ExploreEmptyAction />} />}
          {renderGameNotices(information, offers)}
        </>}
        <NoticeHistory stream="game" older={gamePage?.older ?? null} cursors={cursors} />
      </section>
      </> }]} />
    </PageContainer></OfferClock>
  );
}

function renderGameNotices(notices: GameNotice[], offers: Awaited<ReturnType<typeof loadInboxOfferTargets>>) {
  return (
    <ul className="mt-3 grid gap-3 md:grid-cols-2">
      {notices.map(notice => {
        const offer = notice.kind === "WaitlistOffered" && notice.game_id ? offers?.get(notice.game_id) : undefined;
        const dateFormat = noticeDateFormat(offer?.timeZone ?? notice.time_zone);
        return <ListCard as="li" key={notice.event_id} title={notice.title}>
        <div className="flex flex-wrap items-center justify-between gap-2">
          {!notice.is_read && <span className="rounded-full bg-emerald-50 px-2 py-1 text-xs text-emerald-800">{copy.unread}</span>}
        </div>
        <p className="mt-1 text-sm text-slate-700">{copy.kinds[notice.kind]}</p>
        <p className="mt-1 flex items-center gap-1.5 text-xs text-slate-600">
          <Clock size={13} aria-hidden="true" className="shrink-0 text-slate-500" />
          {dateFormat.format(new Date(notice.occurred_at))}
        </p>
        {offer && <p className="mt-2 text-sm font-semibold text-amber-800">{participationVi.slots.claimBefore(dateFormat.format(new Date(offer.expiresAt)))}</p>}
        {notice.kind === "WaitlistOffered" && offers && !offer && <p className="mt-2 text-sm text-slate-600">{copy.noActiveOffer}</p>}
        <div className="mt-3 flex flex-wrap items-center gap-3 text-sm">
          {offer && <OfferCountdown expiresAt={offer.expiresAt}><Link href={`/my-games#${encodeURIComponent(offer.anchor)}`} prefetch={false} className="primary-button">{copy.claimOffer}</Link></OfferCountdown>}
          {((notice.kind === "WaitlistOffered" && !offers) || notice.kind === "SlotRequested") &&
            <Link href="/my-games#action-heading" prefetch={false} className="sm-action-link">{copy.viewAction}</Link>}
          {notice.kind === "GameRescheduled" && notice.game_id &&
            <Link href={`/my-games#${encodeURIComponent(slotAnchor(notice.game_id))}`} prefetch={false} className="sm-action-link">{copy.viewAction}</Link>}
          {notice.game_id && <Link href={withNavigationSource(`/games/${encodeURIComponent(notice.game_id)}`, "inbox")} prefetch={false} className="sm-action-link">{vi.openGame}</Link>}
          {!notice.is_read && <form action={markGameNoticeRead}>
            <input type="hidden" name="eventId" value={notice.event_id} />
            <PendingButton type="submit" className="filter-button">{copy.markRead}</PendingButton>
          </form>}
        </div>
      </ListCard>;
      })}
    </ul>
  );
}
