import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { Compass } from "lucide-react";
import { PageBackButton } from "@/app/page-back-button";
import { coverPublicationVi, gameCoverVi } from "@/i18n/game-cover-vi";
import { productVi } from "@/i18n/product-vi";
import { createAuthClient, getSessionUser } from "@/modules/auth/server";
import { loadPublicGame, publicCoversEnabled } from "@/modules/games/public-game";
import { requestCoverPublication } from "@/modules/games/cover-publication-actions";
import { GameCoverEditor } from "@/modules/media/photo-editor";

export default async function ManageCover({ params, searchParams }: {
  params: Promise<{ gameId: string }>; searchParams: Promise<{ publication?: string }>;
}) {
  const { gameId } = await params;
  if (process.env.SPORTMAP_GAME_COVER_ENABLED !== "true") notFound();
  const game = await loadPublicGame(gameId);
  if (!game || (game.state !== "open" && game.state !== "full")) notFound();
  const client = await createAuthClient();
  if (!client) notFound();
  if (!await getSessionUser()) redirect(`/login?next=${encodeURIComponent(`/games/${gameId}/cover`)}`);
  const { data } = await client.rpc("sportmap_is_game_host", { target_game_id: gameId });
  if (data !== true) notFound();
  const enabled = publicCoversEnabled();
  const publication = enabled ? (await client.rpc("sportmap_my_cover_publication", { target_game: gameId })).data as {
    version: string; state: keyof typeof coverPublicationVi.states;
  } | null : null;
  const feedback = (await searchParams).publication;
  const canWithdraw = publication?.state === "pending" || publication?.state === "approved";

  return (
    <main className="mx-auto max-w-xl px-6 py-8">
      <PageBackButton href={`/games/${gameId}`} label={game.title} />
      <h1 className="mb-4 mt-3 text-3xl font-bold">{gameCoverVi.manage}</h1>
      <GameCoverEditor gameId={gameId} refreshPublication={enabled} />
      {feedback === "saved" && <p role="status" className="mt-3 text-sm">{coverPublicationVi.saved}</p>}
      {feedback === "error" && <p role="alert" className="mt-3 text-sm">{coverPublicationVi.error}</p>}
      {publication && <section className="mt-4 grid gap-2 rounded-xl border border-slate-200 bg-white p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-base font-bold">{coverPublicationVi.title}</h2>
          <span className="sm-profile-pill">{coverPublicationVi.states[publication.state]}</span>
        </div>
        <p className="text-sm text-slate-600">{coverPublicationVi.help}</p>
        <form action={requestCoverPublication} className="grid gap-2">
          <input type="hidden" name="game" value={gameId} />
          <input type="hidden" name="version" value={publication.version} />
          {!canWithdraw && <input type="hidden" name="consent" value="on" />}
          <button className="filter-button justify-self-start" name="publish" value={canWithdraw ? "false" : "true"}>
            {canWithdraw ? coverPublicationVi.withdraw : coverPublicationVi.request}
          </button>
        </form>
      </section>}
      <div className="mt-5 flex flex-wrap gap-2">
        <Link href={`/games/${gameId}`} prefetch={false} className="sm-btn-soft">{game.title}</Link>
        <Link href="/" prefetch={false} className="sm-btn-secondary"><Compass size={16} aria-hidden="true" />{productVi.sections.explore}</Link>
      </div>
    </main>
  );
}
