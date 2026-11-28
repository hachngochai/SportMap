import { notFound } from "next/navigation";
import { PageBackButton } from "@/app/page-back-button";
import { sessionLocationsEnabled } from "@/config/session-locations";
import { billiardsV5Vi } from "@/i18n/billiards-v5-vi";
import { requireUser } from "@/modules/auth/guard";
import { billiardsDuelResult } from "@/modules/games/billiards/duel-result";
import { BilliardsDuelResultForm } from "@/modules/games/billiards/duel-result-form";
import { PageContainer, PageHeader } from "@/modules/ui/page";

export default async function BilliardsResultPage({ params, searchParams }: {
  params: Promise<{ gameId: string }>; searchParams: Promise<{ saved?: string }>;
}) {
  const { gameId } = await params;
  if (!/^[a-zA-Z0-9-]{1,80}$/.test(gameId) || !(await sessionLocationsEnabled())) notFound();
  const { client } = await requireUser("/games/" + gameId + "/result");
  const [read, query] = await Promise.all([client.rpc("sportmap_billiards_duel_result", { target_game: gameId }), searchParams]);
  if (read.error) throw new Error("Unable to load billiards result.");
  if (!read.data) notFound();
  const result = billiardsDuelResult.parse(read.data), copy = billiardsV5Vi.result;
  return <PageContainer>
    <PageBackButton href={"/games/" + gameId} label={result.title} />
    <PageHeader title={copy.title} description={result.title} />
    <section className="mt-4 max-w-2xl space-y-4">
      {query.saved === "1" && result.canEdit && <p role="status" className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-sm font-semibold text-emerald-900">{copy.saved}</p>}
      {result.canEdit ? <BilliardsDuelResultForm key={result.version} result={result} gameId={gameId} requestId={crypto.randomUUID()} />
        : result.hostScore === null ? <div className="sm-surface p-5 text-sm text-slate-600">{copy.missing}</div> : <div className="sm-scoreboard">
          <p className="text-xs font-bold uppercase tracking-wider text-emerald-200">{copy.unit[result.discipline]}</p>
          <div className="sm-scoreboard-grid">
            <div className="sm-score-col" data-leading={result.hostScore > (result.opponentScore ?? 0) || undefined}>
              <span className="text-xs font-bold text-emerald-100">{copy.host}</span>
              <span className="sm-score-num">{result.hostScore}</span>
            </div>
            <span className="text-lg font-black text-white/60" aria-hidden="true">–</span>
            <div className="sm-score-col" data-leading={(result.opponentScore ?? 0) > result.hostScore || undefined}>
              <span className="text-xs font-bold text-emerald-100">{copy.opponent}</span>
              <span className="sm-score-num">{result.opponentScore}</span>
            </div>
          </div>
          <p className="text-center text-xs font-medium text-emerald-100/85">{copy.unit[result.discipline]} · {copy.host} {result.hostScore} – {result.opponentScore} {copy.opponent}</p>
        </div>}
    </section>
  </PageContainer>;
}
