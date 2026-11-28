import { z } from "zod";
import { allowsAuthMutation, createAuthClient, getSessionUser } from "@/modules/auth/server";
import { readBoundedJson } from "@/modules/map/request-json";
import { pilotGameId, pilotJourneysEnabled, recordPilotGameStep } from "@/modules/games/pilot-journeys";

const input = z.object({ game: z.string().regex(pilotGameId), marker: z.string().max(80) });

export async function POST(request: Request) {
  const empty = new Response(null, { status: 204, headers: { "Cache-Control": "no-store" } });
  if (!pilotJourneysEnabled() || !await allowsAuthMutation()) return empty;
  const parsed = input.safeParse(await readBoundedJson(request, 256));
  if (parsed.success && await getSessionUser()) {
    const client = await createAuthClient();
    if (client) await recordPilotGameStep(client, parsed.data.game, parsed.data.marker, "open");
  }
  return empty;
}
