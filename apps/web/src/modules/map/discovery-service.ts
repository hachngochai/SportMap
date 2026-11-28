import "server-only";
import {sql} from "drizzle-orm";

import { getDatabase } from "@/db/client";
import { authConfig } from "@/modules/auth/config";
import type { Game, Sport } from "@/modules/games/contracts";
import { getSampleGames, sampleSports } from "@/modules/games/sample-games";
import { discoveryCountryCode } from "./country-config";
import { previewCountry } from "./country";
import type { Country } from "./country";
import type { CatalogVenue, DiscoveryPageData, DiscoveryResponse, VenueDiscoveryResponse } from "./discovery-contract";
import type { MapPinsResponse, MapPinTuple } from "./providers/contract";
import type { DiscoveryInput, VenueDiscoveryInput } from "./discovery-input";
import { discoverGamesQuery, discoverMapVenuesQuery, discoverVenuesQuery, discoveryCatalogQuery, discoveryResultLimit, discoveryPlacesQuery, mapVenuesLimit, type PlacesQueryOptions } from "./discovery-query";
import { filterPlaces,normalizePlaceName, placeSearchWords, smartQueryMatchesText, smartSearchGroups, type SearchPlace } from "./places";
import { externalGeocoder } from "./geocoder-config";
import { boundsContain, distanceKm, scanGames } from "./search";
import { discoveryScope, InvalidDiscoveryCursor, readDiscoveryCursor, writeDiscoveryCursor } from "./discovery-cursor";
import {aaEnabled} from "@/config/aa";
import {sessionLocationsEnabled, sessionLocationSchemaConfigured} from "@/config/session-locations";
import {validTimeHorizon} from "../games/time-domain";
import {discoveryV2Enabled} from "@/config/discovery-v2";
import {readDiscoveryUrl} from "./discovery-history";
import {gameQuery,venueQuery} from "./discovery-filters";
import {v6Capabilities} from "@/config/v6";
import {edgePublicCache} from "@/config/edge-cache";
import {createAuthClient,getSessionUser,readSessionBoundary} from "@/modules/auth/server";
import {readOnboarding} from "@/modules/onboarding/server";
import {hasManualSearch} from "@/modules/recommendations/contract";
import {loadPlayerSuggestions,readRecommendationContext,searchRecommendations} from "@/modules/recommendations/service";
import type {DiscoveryActivity} from "@/modules/recommendations/discovery-tools";

export function discoverySource() {
  const source = process.env.DISCOVERY_SOURCE ?? "sample";
  if (source !== "sample" && source !== "database") {
    throw new Error("Invalid discovery source.");
  }
  return source;
}

export async function searchDiscovery(input: DiscoveryInput, now = new Date(), cursor?: string): Promise<DiscoveryResponse> {
  if(input.time&&!validTimeHorizon(input.time,now,previewCountry.timeZone))throw new InvalidDiscoveryTime();
  if (input.waitlistOnly && (process.env.DISCOVERY_WAITLIST_ENABLED !== "true" || authConfig() === null)) {
    if (cursor) throw new InvalidDiscoveryCursor();
    return { results: [], hasMore: false };
  }
  if (discoverySource() === "sample") {
    if (cursor) throw new InvalidDiscoveryCursor();
    if (input.soloOnly || input.waitlistOnly) return { results: [], hasMore: false };
    const endsAt = input.hours ? new Date(now.getTime() + input.hours * 3_600_000).toISOString() : undefined;
    return {
      results: scanGames(getSampleGames(now).filter(game => !input.venueId || game.venue.id === input.venueId), input.area, {query:input.query,sportId: input.sportId, level: input.level, endsAt, endurance: input.endurance,domain:input.domain,criteria:input.criteria,time:input.time,timeZone:previewCountry.timeZone, tonightIn: input.tonight ? previewCountry.timeZone : undefined }, now.toISOString()),
      hasMore: false,
    };
  }

  const country = discoveryCountryCode();
  const [, aa, includeSessionLocations] = await Promise.all([requireSearchRegion(input.area,country),aaEnabled(),sessionLocationsEnabled()]);
  const scope = discoveryScope("games", country, input,includeSessionLocations);
  const position = cursor ? readDiscoveryCursor(cursor, "games", scope, input.area.mode, now) : undefined;
  const anchor = position?.anchor ?? now.toISOString();
  const rows = await getDatabase().execute<{ game: Game; distanceKm: number | null; sortTime: string;skillMatch?:import("../games/search-criteria").SearchMatch|null }>(
    discoverGamesQuery(country, input, new Date(anchor), position,aa,includeSessionLocations,sessionLocationSchemaConfigured()),
  );
  const last = rows.length > discoveryResultLimit ? rows[discoveryResultLimit - 1] : undefined;
  return {
    results: rows.slice(0, discoveryResultLimit).map(({ game, distanceKm,skillMatch }) =>
      ({game,...(distanceKm===null?{}:{distanceKm}),...(skillMatch?{skillMatch}:{})}),
    ),
    hasMore: Boolean(last),
    nextCursor: last ? writeDiscoveryCursor({
      kind: "games", scope, anchor, id: last.game.id, startsAt: last.sortTime, distanceKm: last.distanceKm,
    }) : undefined,
  };
}
export class InvalidDiscoveryTime extends Error{}

export async function searchVenues(input: VenueDiscoveryInput, cursor?: string): Promise<VenueDiscoveryResponse> {
  const { area, sportId } = input;
  if (discoverySource() === "sample") {
    if (cursor) throw new InvalidDiscoveryCursor();
    const catalog = new Map<string, CatalogVenue>();
    for (const { venue, sportId: sport } of getSampleGames(new Date())) {
      const entry = catalog.get(venue.id) ?? { ...venue, sportIds: [] };
      if (!entry.sportIds.includes(sport)) entry.sportIds.push(sport);
      catalog.set(venue.id, entry);
    }
    const results: VenueDiscoveryResponse["results"] = [];
    const queryGroups = input.query ? smartSearchGroups(input.query) : [];
    for (const venue of catalog.values()) {
      if(input.venueId&&venue.id!==input.venueId)continue;
      if(queryGroups.length&&!smartQueryMatchesText(normalizePlaceName(`${venue.name} ${venue.area} ${venue.city}`),queryGroups))continue;
      if (sportId && !venue.sportIds.includes(sportId)) continue;
      if (area.mode === "bounds") {
        if (boundsContain(area.bounds, venue.point)) {
          results.push(input.sortCenter ? { venue, distanceKm: distanceKm(input.sortCenter, venue.point) } : { venue });
        }
      } else if(area.mode==="radius") {
        const distance = distanceKm(area.center, venue.point);
        if (distance <= area.radiusKm) results.push({ venue, distanceKm: distance });
      }
    }
    results.sort((a, b) => (a.distanceKm ?? 0) - (b.distanceKm ?? 0)
      || a.venue.name.localeCompare(b.venue.name, "vi") || a.venue.id.localeCompare(b.venue.id));
    return { results, hasMore: false };
  }
  const country = discoveryCountryCode();
  await requireSearchRegion(input.area,country);
  const now = new Date();
  const hasLocationSchema = sessionLocationSchemaConfigured();
  const scope = discoveryScope("venues", country, input, hasLocationSchema);
  const position = cursor ? readDiscoveryCursor(cursor, "venues", scope, area.mode, now, Boolean(input.sortCenter)) : undefined;
  const rows = await getDatabase().execute<{ venue: CatalogVenue; distanceKm: number | null; sortName: string }>(
    discoverVenuesQuery(country, input, position, hasLocationSchema),
  );
  const last = rows.length > discoveryResultLimit ? rows[discoveryResultLimit - 1] : undefined;
  return {
    results: rows.slice(0, discoveryResultLimit).map(({ venue, distanceKm }) =>
      distanceKm === null ? { venue } : { venue, distanceKm }),
    hasMore: Boolean(last),
    nextCursor: last ? writeDiscoveryCursor({
      kind: "venues", scope, anchor: position?.anchor ?? now.toISOString(),
      id: last.venue.id, sortName: last.sortName, distanceKm: last.distanceKm,
    }) : undefined,
  };
}

export async function searchMapVenues(input: VenueDiscoveryInput): Promise<MapPinsResponse> {
  const { area, sportId } = input;
  if (discoverySource() === "sample") {
    const { results } = await searchVenues(input);
    const pins: MapPinTuple[] = results.map(({ venue }) => [
      venue.id,
      Number(venue.point.lng.toFixed(5)),
      Number(venue.point.lat.toFixed(5)),
      sportId ?? venue.sportIds[0] ?? "football",
    ]);
    return { pins, total: pins.length, truncated: false };
  }
  const country = discoveryCountryCode();
  await requireSearchRegion(area, country);
  const hasLocationSchema = sessionLocationSchemaConfigured();
  const rows = await getDatabase().execute<{ id: string; lng: number; lat: number; sport: string }>(
    discoverMapVenuesQuery(country, input, hasLocationSchema),
  );
  const truncated = rows.length > mapVenuesLimit;
  const visible = truncated ? rows.slice(0, mapVenuesLimit) : rows;
  const pins: MapPinTuple[] = visible.map((row) => [row.id, Number(row.lng), Number(row.lat), row.sport]);
  return { pins, total: pins.length, truncated };
}

export async function loadDiscoveryPage(href?:string): Promise<DiscoveryPageData> {
  const source = discoverySource();
  const now = new Date();
  if (source === "sample") {
    const games = getSampleGames(now);
    const venues = new Map(games.map(({ venue }) => [venue.id, venue]));
    const places = [
      ...previewCountry.anchors.map((anchor) => ({ ...anchor, id: "city:" + anchor.id })),
      ...[...venues.values()].map((venue) => ({
        id: "venue:" + venue.id, label: venue.name + " · " + venue.area + " · " + venue.city, point: venue.point,
      })),
    ];
    const saved = href ? readDiscoveryUrl(href,previewCountry.bounds,{aa:false,v2:false}) : null;
    return {
      source, country: previewCountry, places, sports: sampleSports, games, now: now.toISOString(),
      canSignIn: false, canCreateGame: false, canFindPlayers: false,
      initialFilters: saved?.filters, initialCollection: saved?.collection,
      initialVenues: saved?.collection === "venues" ? await searchVenues(venueQuery(saved.filters)) : undefined,
    };
  }

  const database = getDatabase();
  const countryCode = discoveryCountryCode();
  const capabilityPromise = v6Capabilities();
  const userPromise = getSessionUser();
  const memberPromise = Promise.all([capabilityPromise, userPromise]).then(([cap, user]) => cap.enabled && !!user);
  const onboardingPromise = memberPromise.then(member => member ? readOnboarding() : null);
  const activityPromise = memberPromise.then(async member => member ? (await createAuthClient())?.rpc("sportmap_v6_explore_activity") : null);
  void onboardingPromise.catch(() => {});
  void activityPromise.catch(() => {});
  const [[catalog], aa, v2, sessionPlans, capability, recommendation, boundary] = await Promise.all([edgePublicCache("discovery-catalog:" + countryCode, () => database.execute<{
    country: Omit<Country, "anchors">; anchors: Country["anchors"]; sports: Sport[];
    gameCreationEnabled: boolean; playerDiscoveryEnabled: boolean; coreFeaturesEnabled: boolean; waitlistEnabled: boolean;
  }>(discoveryCatalogQuery(countryCode))), aaEnabled(), discoveryV2Enabled(), sessionLocationsEnabled(), capabilityPromise, readRecommendationContext(), readSessionBoundary()]);
  if (!catalog) throw new Error("Discovery country was not found.");

  const country = { ...catalog.country, anchors: catalog.anchors };
  const saved=href?readDiscoveryUrl(href,country.bounds,{aa,v2,sessionPlans}):null;
  const explicitAll = href && new URL(href).searchParams.get("view") === "all";
  const query = saved ? gameQuery(saved.filters) : {area:{mode:"bounds" as const,bounds:country.bounds}};
  const recommended = recommendation?.eligible && !explicitAll && saved?.collection !== "venues" && !hasManualSearch(query,country.bounds);
  async function initialResults() {
    try {
      if (saved?.collection === "venues") return {initialVenues: await searchVenues(venueQuery(saved.filters))};
      if (recommended) return {initialRecommendation: await searchRecommendations(country.bounds)};
      return {initial: await searchDiscovery(query,now)};
    } catch (error) {
      const initialError = error instanceof InvalidDiscoveryTime ? "time" as const
        : error instanceof UnavailableSearchRegion ? "region" as const : "unavailable" as const;
      return {initialError};
    }
  }
  const [results, suggestions, onboarding, activity] = await Promise.all([
    initialResults(),
    recommended && catalog.playerDiscoveryEnabled ? loadPlayerSuggestions().catch(() => []) : [],
    onboardingPromise,
    activityPromise,
  ]);
  const canSignIn = authConfig() !== null;
  return {
    source, country, sports: catalog.sports, initial:results.initial??{results:[],hasMore:false},
    initialVenues:results.initialVenues, initialError:results.initialError,
    aa,v2,sessionPlans,initialFilters:saved?.filters,initialCollection:saved?.collection, canGeocode: Boolean(externalGeocoder), now: now.toISOString(),
    v6: capability.enabled ? {
      view:explicitAll ? "all" : "personalized", recommendations:recommendation, initial:results.initialRecommendation??null,
      resumeProfile:!!onboarding && !onboarding.hasProfile, boundary:boundary ?? null,
      activity:activity?.data as DiscoveryActivity | undefined,
      players:[...suggestions],
    } : undefined,
    canSignIn, canUseCore: canSignIn && catalog.coreFeaturesEnabled, canCreateGame: canSignIn && catalog.gameCreationEnabled,
    canFindPlayers: canSignIn && catalog.playerDiscoveryEnabled,
    canFindWaitlist: canSignIn && catalog.waitlistEnabled && process.env.DISCOVERY_WAITLIST_ENABLED === "true",
  };
}

export async function searchCatalogPlaces(query: string, options?: PlacesQueryOptions): Promise<SearchPlace[]> {
  if (discoverySource() === "sample") {
    const preview = await loadDiscoveryPage();
    if (preview.source !== "sample") return [];
    let places = preview.places;
    if (options?.area) {
      const area = options.area;
      places = places.flatMap((place) => {
        if (place.id.startsWith("city:")) return [place];
        if (area.mode === "radius") {
          const d = distanceKm(area.center, place.point);
          return d <= area.radiusKm ? [{ ...place, distanceKm: Number(d.toFixed(2)) }] : [];
        }
        if (area.mode === "bounds") {
          return boundsContain(area.bounds, place.point) ? [place] : [];
        }
        return [place];
      });
    }
    return filterPlaces(places, query);
  }
  const country = discoveryCountryCode();
  if (options?.area) await requireSearchRegion(options.area, country);
  const rows = await getDatabase().execute<SearchPlace>(discoveryPlacesQuery(
    country, placeSearchWords(query), sessionLocationSchemaConfigured(), options,
  ));
  return [...rows];
}

export class UnavailableSearchRegion extends Error{}
async function requireSearchRegion(area:DiscoveryInput["area"],country:string){
 if(area.mode!=="region")return;
 const [row]=await getDatabase().execute<{valid:boolean}>(sql`select exists(select from sportmap.search_regions where id=${area.regionId} and catalog_version=${area.catalogVersion} and country_code=${country}) as valid`);
 if(!row?.valid)throw new UnavailableSearchRegion();
}
