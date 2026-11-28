import "server-only";

import { createHmac, timingSafeEqual } from "node:crypto";
import { allowsAuthMutation, createAuthClient, getSessionUser } from "@/modules/auth/server";
import { discoveryCountryCode } from "@/modules/map/country-config";
import type { DiscoveryResponse } from "@/modules/map/discovery-contract";

const receipt = /^([0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12})\.([A-Za-z0-9_-]{43})$/;
export const pilotGameId = /^[a-zA-Z0-9-]{1,80}$/;

export function pilotJourneysEnabled() {
  return process.env.DISCOVERY_SOURCE === "database" && /^[a-f0-9]{64}$/.test(process.env.SPORTMAP_PILOT_JOURNEY_KEY ?? "");
}

function signature(id: string, game: string) {
  return createHmac("sha256", process.env.SPORTMAP_PILOT_JOURNEY_KEY!).update(id + ":" + game).digest("base64url");
}

export function journeyMarker(game: string, from: unknown, value: unknown): string | undefined {
  if (!pilotJourneysEnabled() || !pilotGameId.test(game)) return;
  if (from === "share") return "share";
  const match = typeof value === "string" && receipt.exec(value);
  if (match && timingSafeEqual(Buffer.from(match[2]), Buffer.from(signature(match[1], game)))) return match[0];
}

export async function instrumentGameSearch(response: DiscoveryResponse) {
  if (!pilotJourneysEnabled()) return response;
  try {
    if (!await allowsAuthMutation() || !await getSessionUser()) return response;
    const client = await createAuthClient();
    if (!client) return response;
    const { data } = await client.rpc("sportmap_record_pilot_search", {
      country: discoveryCountryCode(), game_ids: response.results.map(({ game }) => game.id),
    }).abortSignal(AbortSignal.timeout(1_000));
    if (typeof data === "string") {
      response.results = response.results.map(row => ({
        ...row, pilotReceipt: data + "." + signature(data, row.game.id),
      }));
    }
  } catch {
    // Product requests continue independently of pilot telemetry.
  }
  return response;
}

export async function recordPilotGameStep(
  client: NonNullable<Awaited<ReturnType<typeof createAuthClient>>>, game: string, value: unknown, step: "open" | "request",
) {
  const marker = journeyMarker(game, value === "share" ? "share" : null, value);
  if (!marker) return;
  try {
    await client.rpc("sportmap_record_pilot_game_step", {
      country: discoveryCountryCode(), search_id: marker === "share" ? null : marker.split(".")[0], target_game: game, step,
    }).abortSignal(AbortSignal.timeout(1_000));
  } catch {
    // Metrics never determine whether a slot mutation succeeds.
  }
}
