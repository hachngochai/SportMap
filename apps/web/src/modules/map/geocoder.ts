import { createHmac, randomBytes } from "node:crypto";
import { readBoundedJson } from "./request-json";
import type { SearchPlace } from "./places";

type PlaceLookup = { status: "ok"; places: SearchPlace[] } | { status: "busy" };
export interface IGeocoder {
  search(query: string, country: string): Promise<PlaceLookup>;
}

const supported = new Set(["leisure:sports_centre", "leisure:stadium", "leisure:pitch", "leisure:park",
  "boundary:administrative", "place:city", "place:town", "place:village", "place:suburb", "place:quarter",
  "place:neighbourhood", "highway:residential", "highway:primary", "highway:secondary", "highway:tertiary",
  "highway:pedestrian", "highway:living_street"]);
const maxCacheEntries = 128;

export function geocodeQuery(value: unknown): string | null {
  if (typeof value !== "string" || value.length > 100 || !/^[\p{L}\p{M} ,.'’-]+$/u.test(value)) return null;
  const query = value.normalize("NFC").trim().replace(/ +/g, " ");
  return /\p{L}/u.test(query) && query.length >= 3 && query.split(" ").length <= 8 ? query : null;
}

export function nominatimEndpoint(value: string | undefined, allowLoopbackHttp: boolean): URL | null {
  const url = value ? URL.parse(value) : null;
  if (!url || !url.pathname.endsWith("/search") || url.username || url.password || url.search || url.hash
    || url.hostname.toLowerCase().replace(/\.$/, "") === "nominatim.openstreetmap.org") return null;
  const local = allowLoopbackHttp && url.protocol === "http:" && ["127.0.0.1", "[::1]", "localhost"].includes(url.hostname);
  return url.protocol === "https:" || local ? url : null;
}

function publicPlaces(data: unknown, country: string): SearchPlace[] {
  if (!Array.isArray(data)) throw new Error("Invalid geocoder response.");
  const places = new Map<string, SearchPlace>();
  for (const row of data) {
    if (!row || !supported.has(row.category + ":" + row.type) || row.address?.country_code !== country
      || row.address.house_number || !["node", "way", "relation"].includes(row.osm_type)
      || !Number.isSafeInteger(row.osm_id) || row.osm_id < 1
      || typeof row.name !== "string" || !row.name.trim() || row.name.length > 160 || /[\u0000-\u001f\u007f]/.test(row.name)
      || typeof row.lon !== "string" || !row.lon.trim() || typeof row.lat !== "string" || !row.lat.trim()) continue;
    const point = { lng: Number(row.lon), lat: Number(row.lat) };
    if (!Number.isFinite(point.lng) || !Number.isFinite(point.lat) || Math.abs(point.lng) > 180 || Math.abs(point.lat) > 85) continue;
    const id = "geocode:" + row.osm_type + ":" + row.osm_id;
    places.set(id, { id, label: row.name.trim(), point });
    if (places.size === 8) break;
  }
  return [...places.values()];
}

export function createNominatimGeocoder(endpoint: URL, request = fetch, now = Date.now): IGeocoder {
  const key = randomBytes(32);
  const cache = new Map<string, { places: SearchPlace[]; expiresAt: number }>();
  let active = false;
  let nextLookup = 0;

  return {
    async search(query, country) {
      const cacheKey = createHmac("sha256", key).update(country + ":" + query.toLocaleLowerCase()).digest("hex");
      const cached = cache.get(cacheKey);
      const started = now();
      if (cached && cached.expiresAt > started) return { status: "ok", places: cached.places };
      if (active || started < nextLookup) return { status: "busy" };
      active = true;
      nextLookup = started + 1000;
      try {
        const url = new URL(endpoint);
        url.search = new URLSearchParams({
          q: query, format: "jsonv2", limit: "8", countrycodes: country, addressdetails: "1",
        }).toString();
        const response = await request(url, {
          headers: { Accept: "application/json", "User-Agent": "SportMap-geocoder/1" },
          cache: "no-store", redirect: "error", signal: AbortSignal.timeout(2500),
        });
        if (!response.ok) {
          await response.body?.cancel();
          throw new Error("Geocoder unavailable.");
        }
        const places = publicPlaces(await readBoundedJson(response, 32768), country);
        for (const [id, entry] of cache) if (entry.expiresAt <= started) cache.delete(id);
        const oldest = cache.keys().next().value;
        if (cache.size >= maxCacheEntries && oldest !== undefined) cache.delete(oldest);
        cache.set(cacheKey, { places, expiresAt: now() + (places.length ? 600_000 : 60_000) });
        return { status: "ok", places };
      } finally {
        active = false;
      }
    },
  };
}
