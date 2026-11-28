import Link from "next/link";
import { ChevronRight, MailQuestion, MessageCircle, UserSearch, Users } from "lucide-react";
import { EmptyState, ExploreEmptyAction } from "@/modules/ui/empty-state";
import { uiVi } from "@/i18n/ui-vi";
import { notificationVi as copy } from "@/i18n/notification-vi";
import { directChatVi } from "@/i18n/direct-chat-vi";
import { withNavigationSource } from "@/app/navigation";

export type Conversation = {
  kind: "game" | "direct" | "request";
  thread_id: string;
  title: string;
  preview: string | null;
  latest_at: string | null;
  has_unread_notice: boolean;
};

const shortTimeFormat = new Intl.DateTimeFormat("vi-VN", {
  day: "2-digit",
  month: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
  timeZone: "Asia/Ho_Chi_Minh",
});

function monogram(title: string) {
  const parts = title.trim().split(/\s+/).filter(Boolean);
  if (!parts.length) return "?";
  if (parts.length === 1) return [...parts[0]].slice(0, 2).join("").toLocaleUpperCase("vi");
  return ([...parts[0]][0] + [...parts[parts.length - 1]][0]).toLocaleUpperCase("vi");
}

export function ConversationList({ conversations }: { conversations: Conversation[] | null }) {
  return (
    <section className="mt-4" id="conversations" aria-labelledby="conversations-heading">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="flex items-center gap-2 text-lg font-bold" id="conversations-heading">
          <MessageCircle size={19} aria-hidden="true" className="text-emerald-700" />
          <span>{copy.conversations}</span>
          {conversations && conversations.length > 0 && <span className="sm-count-badge">{conversations.length}</span>}
        </h2>
        <Link href="/players" prefetch={false} className="sm-action-link">
          <UserSearch size={16} aria-hidden="true" />
          {directChatVi.findPlayers}
        </Link>
      </div>
      {!conversations ? (
        <p role="alert" className="mt-3 text-sm text-red-800">{copy.conversationsFailed}</p>
      ) : conversations.length === 0 ? (
        <div className="mt-3">
          <EmptyState
            variant="inbox"
            message={uiVi.noConversations}
            action={
              <div className="flex flex-wrap justify-center gap-2">
                <Link href="/players" prefetch={false} className="sm-btn-primary">
                  <UserSearch size={16} aria-hidden="true" />
                  {directChatVi.findPlayers}
                </Link>
                <ExploreEmptyAction />
              </div>
            }
          />
        </div>
      ) : (
        <ul className="sm-thread-list mt-3">
          {conversations.map((thread) => {
            const id = encodeURIComponent(thread.thread_id);
            const href = withNavigationSource(thread.kind === "game" ? `/games/${id}/chat` : `/players/chat/${id}`, "inbox");
            return (
              <li key={href}>
                <Link href={href} prefetch={false} className="sm-thread-row" data-unread={thread.has_unread_notice || undefined}>
                  <span className={`sm-thread-avatar sm-thread-avatar-${thread.kind}`} aria-hidden="true">
                    {thread.kind === "game" ? (
                      <Users size={20} />
                    ) : thread.kind === "request" ? (
                      <MailQuestion size={20} />
                    ) : (
                      <span>{monogram(thread.title)}</span>
                    )}
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <p className="truncate text-[15px] font-bold text-slate-950">{thread.title}</p>
                      {thread.latest_at && (
                        <time dateTime={thread.latest_at} className="shrink-0 text-xs text-slate-500">
                          {shortTimeFormat.format(new Date(thread.latest_at))}
                        </time>
                      )}
                    </div>
                    <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-xs">
                      <span className="sm-thread-kind" data-kind={thread.kind}>
                        {copy.conversationKinds[thread.kind]}
                      </span>
                      {thread.has_unread_notice && (
                        <span className="sm-unread-note">{copy.unread}</span>
                      )}
                    </div>
                    {thread.preview && (
                      <p className="mt-1 line-clamp-1 wrap-anywhere text-sm text-slate-600">{thread.preview}</p>
                    )}
                  </div>
                  <ChevronRight size={18} aria-hidden="true" className="shrink-0 text-slate-400" />
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
