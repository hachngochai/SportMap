import { loadPublicGame } from "@/modules/games/public-game";
import { gameCalendar } from "@/modules/games/calendar";

export async function GET(_request: Request, { params }: { params: Promise<{ gameId: string }> }) {
  const { gameId } = await params;
  const game = await loadPublicGame(gameId);
  if (!game) return new Response(null, { status: 404 });
  return new Response(gameCalendar(gameId, game), {
    headers: {
      "Content-Type": "text/calendar; charset=utf-8",
      "Content-Disposition": `attachment; filename="sportmap-${gameId}.ics"`,
      "Cache-Control": "no-store",
    },
  });
}
