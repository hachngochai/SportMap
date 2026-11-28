import { randomUUID } from "node:crypto";
import { notFound, redirect } from "next/navigation";
import { MessageCircle, Users } from "lucide-react";
import { chatVi as copy } from "@/i18n/chat-vi";
import { directChatVi } from "@/i18n/direct-chat-vi";
import { vi } from "@/i18n/vi";
import { createAuthClient } from "@/modules/auth/server";
import { sendGameMessage } from "@/modules/chat/actions";
import { messageCursor, type GameThread } from "@/modules/chat/contracts";
import { HistoryNavigation } from "@/modules/chat/history-navigation";
import { MessageComposer } from "@/modules/chat/message-composer";
import { safetyReportsEnabled } from "@/modules/trust/service";
import { ReportForm } from "@/modules/trust/report-form";
import { PageBackButton } from "@/app/page-back-button";
import { gameNavigationSource, navigationPaths, withNavigationSource } from "@/app/navigation";
import { productVi } from "@/i18n/product-vi";
import { LiveChatPanel } from "@/modules/live/chat-panel";

export const unstable_dynamicStaleTime = 0;

export default async function GameChatPage({ params, searchParams }: { params: Promise<{ gameId: string }>; searchParams: Promise<{ before?: string | string[]; from?: string | string[] }> }) {
  const { gameId } = await params;
  const query = await searchParams;
  const rawCursor = query.before;
  const before = messageCursor(rawCursor);
  if (rawCursor !== undefined && before === null) notFound();
  if (!/^[a-zA-Z0-9-]{1,80}$/.test(gameId)) notFound();
  const source = gameNavigationSource(query.from);
  const chatPath = withNavigationSource(`/games/${gameId}/chat`, source);
  const fromSection = source === "activity" || source === "inbox" ? source : undefined;
  const backHref = fromSection ? navigationPaths[fromSection] : `/games/${gameId}`;
  const backLabel = fromSection ? productVi.sections[fromSection] : vi.openGame;
  const client = await createAuthClient();
  if (!client) notFound();
  const [authResult, canReport] = await Promise.all([client.auth.getUser(), safetyReportsEnabled()]);
  if (!authResult.data.user) redirect("/login?next=" + encodeURIComponent(chatPath));

  const { data, error } = await client.rpc("sportmap_game_thread_page", { target_game_id: gameId, before_message: before });
  if (error) throw new Error("Unable to load game chat.");
  const thread = data as GameThread | null;
  if (!thread) return (
    <main className="mx-auto max-w-2xl px-4 py-8">
      <h1 className="text-2xl font-bold">{copy.unavailable}</h1>
      <p className="mt-2 text-sm text-slate-600">{copy.unavailableHelp}</p>
      <PageBackButton href={backHref} label={backLabel} />
    </main>
  );

  const format = new Intl.DateTimeFormat("vi-VN", { dateStyle: "short", timeStyle: "short", timeZone: thread.time_zone });
  return (
    <main className="mx-auto max-w-2xl px-4 py-6 sm:px-6 sm:py-8">
      <PageBackButton href={backHref} label={backLabel} />
      <section className="sm-chat-shell mt-3">
        <header className="sm-chat-header">
          <span className="sm-thread-avatar sm-thread-avatar-game" aria-hidden="true"><Users size={20} /></span>
          <div className="min-w-0 flex-1">
            <h1 className="truncate text-lg font-extrabold text-slate-950 sm:text-xl">{thread.title}</h1>
            <p className="mt-0.5 text-xs font-semibold text-emerald-800">{directChatVi.groupBadge} · {copy.intro}</p>
          </div>
        </header>

        <LiveChatPanel latest={thread.page.messages.at(-1)?.id ?? null} historyHref={before ? chatPath : undefined}>
          <div className="sm-chat-body">
            <HistoryNavigation path={chatPath} older={thread.page.older} isHistory={before !== null} />
            {thread.page.messages.length === 0 ? (
              <div className="sm-chat-empty">
                <span className="sm-chat-empty-icon" aria-hidden="true"><MessageCircle size={24} /></span>
                <p className="font-semibold text-slate-900">{before ? copy.historyEmpty : copy.empty}</p>
              </div>
            ) : (
              <ol className="sm-chat-stream" aria-label={copy.title}>
                {thread.page.messages.map((message) => (
                  <li key={message.id} className={`sm-chat-row ${message.mine ? "is-mine" : "is-theirs"}`}>
                    <div className="min-w-0 max-w-[85%]">
                      {!message.mine && <p className="mb-1 pl-1 text-xs font-bold text-slate-600">{message.alias}</p>}
                      <div className={message.mine ? "sm-bubble sm-bubble-mine" : "sm-bubble sm-bubble-theirs"}>
                        <p className="wrap-anywhere whitespace-pre-wrap">
                          <span className="sr-only">{message.mine ? copy.mine + " " : message.alias + " "}</span>
                          {message.text}
                        </p>
                      </div>
                      <time dateTime={message.sent_at} className={`mt-1 block px-1 text-[11px] text-slate-500 ${message.mine ? "text-right" : ""}`}>
                        {format.format(new Date(message.sent_at))}
                      </time>
                      {!message.mine && canReport && <div className="mt-1"><ReportForm kind="game_message" id={message.id} /></div>}
                    </div>
                  </li>
                ))}
              </ol>
            )}
          </div>

          <div className="sm-chat-footer">
            {before ? null : thread.can_send ? (
              <MessageComposer id={gameId} initialRequestId={randomUUID()} send={sendGameMessage} />
            ) : (
              <div role="status" className="rounded-xl border border-slate-200 bg-slate-50 p-3 text-sm text-slate-600">
                <p className="font-semibold">{copy.readonly}</p>
                <p className="mt-1">{copy.readonlyHelp}</p>
              </div>
            )}
          </div>
        </LiveChatPanel>
      </section>
    </main>
  );
}
