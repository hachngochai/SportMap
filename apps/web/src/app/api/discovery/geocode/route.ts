import { discoveryCountryCode } from "@/modules/map/country-config";
import { externalGeocoder } from "@/modules/map/geocoder-config";
import { geocodeQuery } from "@/modules/map/geocoder";
import { readBoundedJson } from "@/modules/map/request-json";

const headers = { "Cache-Control": "no-store" };

export async function POST(request: Request) {
  if (!externalGeocoder || process.env.DISCOVERY_SOURCE !== "database") return Response.json({}, { status: 404, headers });
  const origin = process.env.APP_ORIGIN ? URL.parse(process.env.APP_ORIGIN) : null;
  if (!origin || request.headers.get("origin") !== origin.origin) return Response.json({}, { status: 403, headers });
  if (request.headers.get("content-type")?.split(";")[0].trim().toLowerCase() !== "application/json") {
    return Response.json({}, { status: 415, headers });
  }
  const query = geocodeQuery(await readBoundedJson(request, 1024));
  const country = discoveryCountryCode().toLowerCase();
  if (!query || !/^[a-z]{2}$/.test(country)) return Response.json({}, { status: 400, headers });
  try {
    const result = await externalGeocoder.search(query, country);
    return result.status === "busy" ? Response.json({}, { status: 429, headers: { ...headers, "Retry-After": "2" } })
      : Response.json({ places: result.places }, { headers });
  } catch {
    // Fetch errors can contain the query URL.
    return Response.json({}, { status: 503, headers });
  }
}
