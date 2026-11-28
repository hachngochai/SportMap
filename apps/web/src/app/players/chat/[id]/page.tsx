import { randomUUID } from "node:crypto";
import { notFound, redirect } from "next/navigation";
import { z } from "zod";
import { Check, CheckCircle2, Clock, ExternalLink, MessageCircle, ShieldAlert, X } from "lucide-react";
import { playersVi as copy } from "@/i18n/players-vi";
import { chatVi } from "@/i18n/chat-vi";
import { createAuthClient } from "@/modules/auth/server";
import { directChatVi } from "@/i18n/direct-chat-vi";
import { ChatRefresh } from "@/modules/chat/chat-refresh";
import { PendingButton } from "@/app/pending-button";
import Link from "next/link";
import { answerInvite, sendMessage } from "@/modules/players/actions";
import { HistoryNavigation } from "@/modules/chat/history-navigation";
import { MessageComposer } from "@/modules/chat/message-composer";
import { safetyReportsEnabled } from "@/modules/trust/service";
import { ReportForm } from "@/modules/trust/report-form";
import { messageCursor } from "@/modules/chat/contracts";
import type { Thread } from "@/modules/players/types";
import { PageBackButton } from "@/app/page-back-button";
import { productVi } from "@/i18n/product-vi";
import { withNavigationSource } from "@/app/navigation";
import { LiveChatPanel } from "@/modules/live/chat-panel";

export const unstable_dynamicStaleTime = 0;

function monogram(alias: string) {
  const parts = alias.trim().split(/\s+/).filter(Boolean);
  if (!parts.length) return "?";
  if (parts.length === 1) return [...parts[0]].slice(0, 2).join("").toLocaleUpperCase("vi");
  return ([...parts[0]][0] + [...parts[parts.length - 1]][0]).toLocaleUpperCase("vi");
}

export default async function ChatPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ before?: string | string[]; from?: string | string[]; error?: string }> }) {
  const { id } = await params;
  const query = await searchParams;
  const rawCursor = query.before;
  const before = messageCursor(rawCursor);
  if (rawCursor !== undefined && before === null) notFound();
  if (!z.uuid().safeParse(id).success) notFound();
  const fromInbox = query.from === "inbox";
  const chatPath = withNavigationSource(`/players/chat/${id}`, fromInbox ? "inbox" : undefined);
  const client = await createAuthClient();
  if (!client) notFound();
  const [authResult, canReport] = await Promise.all([client.auth.getUser(), safetyReportsEnabled()]);
  if (!authResult.data.user) redirect("/login?next=" + encodeURIComponent(chatPath));
  const { data, error } = await client.rpc("sportmap_player_thread_page", { target_invite: id, before_message: before });
  if (error) throw new Error("Unable to load direct chat.");
  if (!data) notFound();
  const thread = data as Thread;
  const initials = monogram(thread.alias);

  return (
    <main className="mx-auto max-w-2xl px-4 py-6 sm:px-6 sm:py-8">
      <PageBackButton href={fromInbox ? "/notifications" : "/players"} label={fromInbox ? productVi.sections.inbox : copy.invites} />
      <section className="sm-chat-shell mt-3">
        <header className="sm-chat-header">
          <span className="sm-thread-avatar sm-thread-avatar-direct" aria-hidden="true">{initials}</span>
          <div className="min-w-0 flex-1">
            <h1 className="truncate text-lg font-extrabold text-slate-950 sm:text-xl">{thread.alias}</h1>
            <p className="mt-0.5 flex flex-wrap items-center gap-2 text-xs font-semibold">
              {thread.state === "accepted" ? (
                <span className="inline-flex items-center gap-1 text-emerald-800">
                  <CheckCircle2 size={13} aria-hidden="true" />
                  {directChatVi.connected}
                </span>
              ) : (
                <span className="inline-flex items-center gap-1 text-amber-800">
                  <Clock size={13} aria-hidden="true" />
                  {directChatVi.pendingBadge}
                </span>
              )}
            </p>
          </div>
          {thread.game_id && (
            <Link href={`/games/${thread.game_id}`} prefetch={false} className="sm-btn-soft shrink-0 text-xs">
              <ExternalLink size={14} aria-hidden="true" />
              {directChatVi.game}
            </Link>
          )}
        </header>

        <LiveChatPanel latest={thread.page.messages.at(-1)?.id ?? null} historyHref={before ? chatPath : undefined}>
          {query.error && <p role="alert" className="mx-4 mt-3 text-sm font-semibold text-red-800">{copy.failed}</p>}

          {thread.state === "pending" && (
            <div role="status" className="sm-chat-banner">
              <p className="text-sm">{thread.incoming ? directChatVi.incoming : thread.can_open ? directChatVi.firstMessage : directChatVi.waiting}</p>
              {thread.incoming && (
                <form action={answerInvite} className="mt-3 flex flex-wrap gap-2">
                  <input type="hidden" name="id" value={id} />
                  <input type="hidden" name="returnToChat" value="on" />
                  <PendingButton name="answer" value="accepted" className="primary-button">
                    <Check size={16} aria-hidden="true" />
                    {directChatVi.accept}
                  </PendingButton>
                  <PendingButton name="answer" value="declined" className="filter-button">
                    <X size={16} aria-hidden="true" />
                    {directChatVi.decline}
                  </PendingButton>
                </form>
              )}
              {!thread.incoming && (
                <form action={answerInvite} className="mt-3">
                  <input type="hidden" name="id" value={id} />
                  <input type="hidden" name="returnToChat" value="on" />
                  <PendingButton name="answer" value="withdrawn" className="filter-button">{copy.withdraw}</PendingButton>
                </form>
              )}
            </div>
          )}

          <div className="sm-chat-body">
            <HistoryNavigation path={chatPath} older={thread.page.older} isHistory={before !== null} />
            {thread.page.messages.length === 0 ? (
              <div className="sm-chat-empty">
                <span className="sm-chat-empty-icon" aria-hidden="true"><MessageCircle size={24} /></span>
                <p className="font-semibold text-slate-900">{before ? chatVi.historyEmpty : copy.noMessages}</p>
                {!before && <p className="text-xs text-slate-600">{directChatVi.emptyHint}</p>}
              </div>
            ) : (
              <ol className="sm-chat-stream" aria-label={copy.chat}>
                {thread.page.messages.map((message) => (
                  <li key={message.id} className={`sm-chat-row ${message.mine ? "is-mine" : "is-theirs"}`}>
                    {!message.mine && <span className="sm-chat-mini-avatar" aria-hidden="true">{initials}</span>}
                    <div className="min-w-0 max-w-[82%]">
                      <div className={message.mine ? "sm-bubble sm-bubble-mine" : "sm-bubble sm-bubble-theirs"}>
                        <p className="wrap-anywhere whitespace-pre-wrap">
                          <span className="sr-only">{message.mine ? chatVi.mine + " " : thread.alias + " "}</span>
                          {message.text}
                        </p>
                      </div>
                      {!message.mine && canReport && <div className="mt-1"><ReportForm kind="direct_message" id={message.id} /></div>}
                    </div>
                  </li>
                ))}
              </ol>
            )}
          </div>

          <div className="sm-chat-footer">
            {!before && (thread.can_send || thread.can_open) && (
              <MessageComposer id={id} initialRequestId={randomUUID()} send={sendMessage} />
            )}
            {!before && !thread.can_send && !thread.can_open && <ChatRefresh />}
          </div>
        </LiveChatPanel>
      </section>

      <details className="sm-chat-safety mt-4 text-sm">
        <summary className="inline-flex cursor-pointer items-center gap-1.5 font-semibold text-red-800">
          <ShieldAlert size={16} aria-hidden="true" />
          {copy.block}
        </summary>
        <form action={answerInvite} className="mt-3 grid gap-3">
          <input type="hidden" name="id" value={id} />
          <input type="hidden" name="answer" value="blocked" />
          <input type="hidden" name="returnToChat" value="on" />
          <label className="flex items-start gap-2 text-slate-700">
            <input required type="checkbox" name="confirm" className="mt-1" />
            {copy.blockConfirm}
          </label>
          <button className="sm-btn-danger justify-self-start">{copy.block}</button>
        </form>
      </details>
    </main>
  );
}
