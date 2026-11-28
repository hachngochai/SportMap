import {UnavailableSearchRegion} from "@/modules/map/discovery-service";
import { readBoundedJson } from "@/modules/map/request-json";
import { discoveryPageInput } from "@/modules/map/discovery-input";
import { InvalidDiscoveryCursor } from "@/modules/map/discovery-cursor";
import { searchDiscovery,InvalidDiscoveryTime } from "@/modules/map/discovery-service";
import { instrumentGameSearch } from "@/modules/games/pilot-journeys";
import {aaEnabled} from "@/config/aa";
import {discoveryV2Enabled} from "@/config/discovery-v2";
import {sessionLocationsEnabled} from "@/config/session-locations";

const bodyLimit = 8_192;

function json(data: unknown, status = 200) {
  return Response.json(data, { status, headers: { "Cache-Control": "no-store" } });
}

export async function POST(request: Request) {
  const contentType = request.headers.get("content-type")?.split(";")[0].trim().toLowerCase();
  if (contentType !== "application/json") return json({ error: "unsupported_media_type" }, 415);

  const parsed = discoveryPageInput.safeParse(await readBoundedJson(request, bodyLimit));
  if (!parsed.success) return json({ error: "invalid_search" }, 400);

  try {
    const { cursor, ...filters } = parsed.data;
    const [aa, v2, locations] = await Promise.all([
      filters.domain || filters.time ? aaEnabled() : true,
      filters.criteria ? discoveryV2Enabled() : true,
      filters.criteria?.pickleball ? sessionLocationsEnabled() : true,
    ]);
    if (!aa || !v2 || !locations) return json({ error: "invalid_search" }, 400);
    const response = await searchDiscovery(filters, new Date(), cursor);
    return json(cursor ? response : await instrumentGameSearch(response));
  } catch (error) {
    if(error instanceof UnavailableSearchRegion)return json({error:"region_unavailable"},422);
    if (error instanceof InvalidDiscoveryCursor) return json({ error: "invalid_cursor" }, 400);
    if(error instanceof InvalidDiscoveryTime)return json({error:"invalid_search",reason:"invalid_time"},400);
    // Query errors can contain parameter values, including the temporary search pin.
    console.error("Discovery query failed.");
    return json({ error: "discovery_unavailable" }, 503);
  }
}
