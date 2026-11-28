import { notFound, redirect } from "next/navigation";
import { loadPublicGame } from "@/modules/games/public-game";
import { createAuthClient } from "@/modules/auth/server";
import { gameChatEnabled } from "@/modules/chat/service";
import { StartDirectButton } from "@/modules/chat/start-direct-button";
import { directChatVi as copy } from "@/i18n/direct-chat-vi";
import { vi } from "@/i18n/vi";
import { PageBackButton } from "@/app/page-back-button";

export default async function ContactHost({ params }: { params: Promise<{ gameId: string }> }) {
  const { gameId } = await params;
  const game = await loadPublicGame(gameId);
  if (!game || !game.accepts_requests || !["open", "full"].includes(game.state) || !(await gameChatEnabled())) notFound();
  const client = await createAuthClient();
  if (!client) notFound();
  if (!(await client.auth.getUser()).data.user) redirect("/login?next=" + encodeURIComponent(`/games/${gameId}/contact`));
  if ((await client.rpc("sportmap_is_game_host", { target_game_id: gameId })).data === true) redirect("/notifications");
  return <main className="mx-auto max-w-xl px-4 py-8 sm:px-6">
    <PageBackButton href={`/games/${gameId}`} label={vi.openGame} />
    <h1 className="mt-4 text-2xl font-bold">{copy.title}</h1>
    <p className="mt-2 font-semibold">{game.title} · {game.venue}</p>
    <p className="mt-3 text-sm text-slate-700">{copy.intro}</p>
    <StartDirectButton game={gameId} host />
  </main>;
}
