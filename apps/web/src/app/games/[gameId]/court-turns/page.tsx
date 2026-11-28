import { notFound } from "next/navigation";
import { PageBackButton } from "@/app/page-back-button";
import { sessionLocationsEnabled } from "@/config/session-locations";
import { requireUser } from "@/modules/auth/guard";
import { courtRotationVi as copy } from "@/i18n/court-rotation-vi";
import { billiardsV5Vi } from "@/i18n/billiards-v5-vi";
import { courtRotation } from "@/modules/games/court-rotation";
import { RotationBoard } from "@/modules/games/court-rotation-board";
import { PageContainer, PageHeader } from "@/modules/ui/page";

export default async function CourtTurnsPage({ params, searchParams }: {
  params: Promise<{ gameId: string }>; searchParams: Promise<{ saved?: string; groups?: string }>;
}) {
  const { gameId } = await params;
  if (!/^[a-zA-Z0-9-]{1,80}$/.test(gameId) || !await sessionLocationsEnabled()) notFound();
  const { client } = await requireUser(`/games/${gameId}/court-turns`);
  const [result, query] = await Promise.all([client.rpc("sportmap_court_rotation", { target_game:gameId }), searchParams]);
  if (result.error) throw new Error("Unable to load court turns.");
  if (!result.data) notFound();
  const board = courtRotation.parse(result.data);
  const requests = {
    presence: board.canRun ? Object.fromEntries(board.people.map(person => [person.key,crypto.randomUUID()])) : {},
    round: crypto.randomUUID(),
    discard: crypto.randomUUID(),
    groups: crypto.randomUUID(),
  };
  return <PageContainer>
    <PageBackButton href={`/games/${gameId}`} label={board.title} />
    <PageHeader title={board.resource==="table"?billiardsV5Vi.tableTurns:copy.rotation} description={board.title} />
    <section className="mt-4 max-w-3xl">
      {query.saved === "1" && board.canEdit && <p role="status" className="mb-3 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-sm font-semibold text-emerald-900">{copy.rotationSaved}</p>}
      {query.groups === "1" && board.canEdit && <p role="status" className="mb-3 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-sm font-semibold text-emerald-900">{copy.skillGroups.saved}</p>}
      <RotationBoard key={board.revision + ":" + board.version} board={board} gameId={gameId} requests={requests} />
    </section>
  </PageContainer>;
}
