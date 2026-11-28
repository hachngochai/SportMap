import {UnavailableSearchRegion} from "@/modules/map/discovery-service";
import { readBoundedJson } from "@/modules/map/request-json";
import { venueDiscoveryPageInput } from "@/modules/map/discovery-input";
import { InvalidDiscoveryCursor } from "@/modules/map/discovery-cursor";
import { searchVenues } from "@/modules/map/discovery-service";

function json(data: unknown, status = 200) {
  return Response.json(data, { status, headers: { "Cache-Control": "no-store" } });
}

export async function POST(request: Request) {
  const contentType = request.headers.get("content-type")?.split(";")[0].trim().toLowerCase();
  if (contentType !== "application/json") return json({ error: "unsupported_media_type" }, 415);
  const parsed = venueDiscoveryPageInput.safeParse(await readBoundedJson(request, 2_048));
  if (!parsed.success) return json({ error: "invalid_search" }, 400);

  try {
    const { cursor, ...filters } = parsed.data;
    return json(await searchVenues(filters, cursor));
  } catch (error) {
    if(error instanceof UnavailableSearchRegion)return json({error:"region_unavailable"},422);
    if (error instanceof InvalidDiscoveryCursor) return json({ error: "invalid_cursor" }, 400);
    console.error("Venue discovery query failed.");
    return json({ error: "discovery_unavailable" }, 503);
  }
}
