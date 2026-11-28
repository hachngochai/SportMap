import { notFound, redirect } from "next/navigation";
import { ArrowLeftRight, CheckCircle2 } from "lucide-react";
import { PageBackButton } from "@/app/page-back-button";
import { sessionLocationsEnabled } from "@/config/session-locations";
import { footballLineupVi as copy } from "@/i18n/football-lineup-vi";
import { createAuthClient } from "@/modules/auth/server";
import { footballLineup, footballSideSuccess, type LineupSide } from "@/modules/games/football/lineup";
import { FootballLineupForm, FootballPitchPreview } from "@/modules/games/football/lineup-form";
import { AnswerFootballSide, OfferFootballSide } from "@/modules/games/football/side-move-forms";
import { PageContainer, PageHeader } from "@/modules/ui/page";

export default async function FootballLineupPage({ params, searchParams }: {
  params: Promise<{ gameId: string }>; searchParams: Promise<{ saved?: string; move?: string }>;
}) {
  const { gameId } = await params;
  if (!/^[a-zA-Z0-9-]{1,80}$/.test(gameId) || !await sessionLocationsEnabled()) notFound();
  const client = await createAuthClient();
  if (!client) notFound();
  const { data: { user } } = await client.auth.getUser();
  if (!user) redirect("/login?next=" + encodeURIComponent(`/games/${gameId}/lineup`));
  const result = await client.rpc("sportmap_football_lineup", { target_game: gameId });
  if (result.error) throw new Error("Unable to load the football lineup.");
  if (!result.data) notFound();
  const plan = footballLineup.parse(result.data);
  const query = await searchParams;
  const saved = plan.canEdit && query.saved === "1";
  const moved = footballSideSuccess.safeParse(query.move);
  const readOnlyAssignments: Record<string, LineupSide | undefined> = Object.fromEntries(
    plan.seats.map((seat) => [seat.key, seat.side ?? undefined]),
  );

  return (
    <PageContainer>
      <PageBackButton href={`/games/${gameId}`} label={plan.title} />
      <PageHeader title={copy.title} description={plan.title} />
      <section className="mt-4 grid max-w-3xl gap-4">
        {saved && (
          <p role="status" className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-semibold text-emerald-900">
            <CheckCircle2 size={17} aria-hidden="true" className="shrink-0 text-emerald-700" />
            {copy.saved}
          </p>
        )}
        {moved.success && (
          <p role="status" className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-semibold text-emerald-900">
            <CheckCircle2 size={17} aria-hidden="true" className="shrink-0 text-emerald-700" />
            {copy.moves.results[moved.data]}
          </p>
        )}

        {(plan.moveKeys.length > 0 || plan.moves.length > 0) && (
          <section className="sm-surface grid gap-3 p-4" aria-labelledby="football-side-moves">
            <h2 id="football-side-moves" className="flex items-center gap-2 text-base font-bold text-slate-900">
              <ArrowLeftRight size={17} aria-hidden="true" className="text-emerald-700" />
              {copy.moves.heading}
            </h2>
            {plan.canEdit && (
              <>
                <p className="text-sm text-slate-600">{copy.moves.hint}</p>
                <OfferFootballSide key={`${plan.revision}:${plan.version}`} plan={plan} gameId={gameId} revision={plan.revision} offerKey={crypto.randomUUID()} />
              </>
            )}
            {plan.moves.length > 0 && (
              <ul className="grid gap-2">
                {plan.moves.map((move) => (
                  <AnswerFootballSide
                    key={move.id}
                    move={move}
                    player={plan.seats.find((seat) => seat.key === move.seatKey)?.player}
                    gameId={gameId}
                    revision={plan.revision}
                  />
                ))}
              </ul>
            )}
          </section>
        )}

        {plan.canEdit ? (
          <FootballLineupForm key={plan.revision + ":" + plan.version} plan={plan} gameId={gameId} requestId={crypto.randomUUID()} />
        ) : plan.seats.length === 0 ? (
          <div className="sm-surface p-5 text-sm text-slate-600">{copy.empty}</div>
        ) : (
          <FootballPitchPreview seats={plan.seats} sideSize={plan.sideSize} assignments={readOnlyAssignments} useYourself />
        )}
      </section>
    </PageContainer>
  );
}
