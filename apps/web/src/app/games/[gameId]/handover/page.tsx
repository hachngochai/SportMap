import { notFound } from "next/navigation";
import { PageBackButton } from "@/app/page-back-button";
import { sessionLocationsEnabled } from "@/config/session-locations";
import { gameHandoverVi as copy } from "@/i18n/game-handover-vi";
import { vi } from "@/i18n/vi";
import { requireUser } from "@/modules/auth/guard";
import { gameHandover, gameHandoverId } from "@/modules/games/handover";
import { GameHandoverPanel } from "@/modules/games/handover-panel";
import { handoverOutcome } from "@/modules/groups/handover";
import { PageContainer, PageHeader } from "@/modules/ui/page";

export default async function GameHandoverPage({ params, searchParams }: {
  params: Promise<{ gameId: string }>;
  searchParams: Promise<{ result?: string }>;
}) {
  const game = gameHandoverId.safeParse((await params).gameId);
  if (!game.success || !await sessionLocationsEnabled()) notFound();
  const { client } = await requireUser("/games/" + game.data + "/handover");
  const [result, query] = await Promise.all([
    client.rpc("sportmap_game_handover", { target_game: game.data }),
    searchParams,
  ]);
  if (result.error) throw new Error("Unable to load the host transfer.");
  if (!result.data) notFound();
  const state = gameHandover.parse(result.data);
  return <PageContainer>
    <PageBackButton href={"/games/" + game.data} label={vi.openGame} />
    <PageHeader title={copy.heading} description={copy.help} />
    <p className="mt-3 font-semibold wrap-anywhere">{state.title}</p>
    <GameHandoverPanel game={game.data} state={state} result={handoverOutcome.safeParse(query.result).data} />
  </PageContainer>;
}
