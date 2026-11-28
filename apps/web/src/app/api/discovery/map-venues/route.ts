import { UnavailableSearchRegion, searchMapVenues } from "@/modules/map/discovery-service";
import { readBoundedJson } from "@/modules/map/request-json";
import { venueDiscoveryInput } from "@/modules/map/discovery-input";

function json(data: unknown, status = 200) {
  return Response.json(data, { status, headers: { "Cache-Control": "no-store" } });
}

export async function POST(request: Request) {
  const contentType = request.headers.get("content-type")?.split(";")[0].trim().toLowerCase();
  if (contentType !== "application/json") return json({ error: "unsupported_media_type" }, 415);
  const parsed = venueDiscoveryInput.safeParse(await readBoundedJson(request, 2_048));
  if (!parsed.success) return json({ error: "invalid_search" }, 400);

  try {
    return json(await searchMapVenues(parsed.data));
  } catch (error) {
    if (error instanceof UnavailableSearchRegion) return json({ error: "region_unavailable" }, 422);
    console.error("Map venue discovery query failed.");
    return json({ error: "discovery_unavailable" }, 503);
  }
}
