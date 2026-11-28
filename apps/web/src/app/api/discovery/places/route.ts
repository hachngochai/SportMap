import { readBoundedJson } from "@/modules/map/request-json";
import { searchCatalogPlaces, UnavailableSearchRegion } from "@/modules/map/discovery-service";
import { scopedTextSearchInput } from "@/modules/map/discovery-input";
import { validSearchText } from "@/modules/map/places";

const headers = { "Cache-Control": "no-store" };

export async function POST(request: Request) {
  if (request.headers.get("content-type")?.split(";")[0].trim().toLowerCase() !== "application/json") {
    return Response.json({ error: "unsupported_media_type" }, { status: 415, headers });
  }
  const payload = await readBoundedJson(request, 2048);
  try {
    if (typeof payload === "string") {
      const query = payload.trim();
      if (query.length < 2 || !validSearchText(query)) {
        return Response.json({ error: "invalid_search" }, { status: 400, headers });
      }
      return Response.json({ places: await searchCatalogPlaces(query) }, { headers });
    }
    const parsed = scopedTextSearchInput.safeParse(payload);
    if (!parsed.success) {
      return Response.json({ error: "invalid_search" }, { status: 400, headers });
    }
    const { query, area, sportId } = parsed.data;
    return Response.json({ places: await searchCatalogPlaces(query, { area, sportId }) }, { headers });
  } catch (error) {
    if (error instanceof UnavailableSearchRegion) {
      return Response.json({ error: "region_unavailable" }, { status: 422, headers });
    }
    console.error("Catalog search failed.");
    return Response.json({ error: "search_unavailable" }, { status: 503, headers });
  }
}
