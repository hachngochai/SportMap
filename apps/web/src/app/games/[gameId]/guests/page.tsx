import { notFound } from "next/navigation";
import { requireUser } from "@/modules/auth/guard";
import { sessionLocationsEnabled } from "@/config/session-locations";
import { SessionCapacityForm } from "@/modules/games/session-capacity-form";
import { managedCapacitySchema } from "@/modules/games/session-capacity";
import { sessionCapacityVi } from "@/i18n/session-capacity-vi";
import { guestSeatList } from "@/modules/games/guest-seats";
import { GuestSeatControls } from "@/modules/games/guest-seat-controls";
import { loadPublicGame } from "@/modules/games/public-game";
import { PageContainer, PageHeader } from "@/modules/ui/page";
import { PageBackButton } from "@/app/page-back-button";
import { guestSeatVi as copy } from "@/i18n/guest-seats-vi";
import { pickleballV5Vi } from "@/i18n/pickleball-v5-vi";
import { pickleballAllowsGuests } from "@/modules/games/pickleball/plan";

export default async function GameGuestsPage({ params }: { params: Promise<{ gameId: string }> }) {
  const { gameId } = await params;
  if (!/^[a-zA-Z0-9-]{1,80}$/.test(gameId)) notFound();
  const path = "/games/" + gameId;
  const { client } = await requireUser(path + "/guests");
  if (!await sessionLocationsEnabled()) notFound();
  const [result, capacity] = await Promise.all([
    client.rpc("sportmap_game_guests", { target_game: gameId }),
    client.rpc("sportmap_game_capacity", { target_game: gameId }),
  ]);
  if (result.error || capacity.error) throw new Error("Cannot load guest seats.");
  if (!result.data || !capacity.data) notFound();
  const game = await loadPublicGame(gameId);
  if (!game) notFound();
  const canReserve = pickleballAllowsGuests(game.brief.pickleball);
  const plan = managedCapacitySchema.parse(capacity.data);

  return <PageContainer>
    <PageBackButton href={path} label={copy.viewGame} />
    <PageHeader title={canReserve ? copy.heading : sessionCapacityVi.heading} description={game.title} />
    <p className="mt-2 max-w-xl text-sm text-slate-600">{canReserve ? copy.introduction : pickleballV5Vi.ratedGuests}</p>
    {canReserve ? <>
    <GuestSeatControls gameId={gameId} guestList={guestSeatList.parse(result.data)} reservationId={crypto.randomUUID()} />
    <details className="mt-6">
      <summary className="min-h-11 cursor-pointer py-2 font-semibold">{sessionCapacityVi.heading}</summary>
      <SessionCapacityForm gameId={gameId} current={plan} requestId={crypto.randomUUID()} />
    </details>
    </> : <SessionCapacityForm gameId={gameId} current={plan} requestId={crypto.randomUUID()} />}
  </PageContainer>;
}
