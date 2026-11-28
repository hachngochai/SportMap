import {normalizePlaceName,placeSearchWords} from "./places.ts";
import type { Game, GameResult } from "@/modules/games/contracts";
import {matchesAssessment,type SportDomainFilter} from "../games/sport-domain.ts";
import {matchesGameTime,type GameTimeFilter} from "../games/time-domain.ts";
import {searchMatchKind,type SearchCriteria} from "../games/search-criteria.ts";
import {matchesRunningMetrics} from "../games/running/plan.ts";
import {matchesCyclingMetrics} from "../games/cycling/plan.ts";

export type Point = { lng: number; lat: number };
export type Bounds = { west: number; south: number; east: number; north: number };

export const scanRadiiKm = [1, 3, 5, 10] as const;
export type RadiusKm = (typeof scanRadiiKm)[number];
export const defaultRadiusKm: RadiusKm = 3;

export type EnduranceFilter = { sport: "running" | "cycling"; distanceKm?: number; target?: number };

export type SearchArea =
  | { mode: "bounds"; bounds: Bounds }
  | { mode:"region";regionId:string;catalogVersion:string }
  | { mode: "radius"; center: Point; radiusKm: RadiusKm };

const earthRadiusKm = 6371.0088;
const radians = Math.PI / 180;

export function distanceKm(from: Point, to: Point) {
  const latDelta = (to.lat - from.lat) * radians;
  const lngDelta = (to.lng - from.lng) * radians;
  const haversine = Math.sin(latDelta / 2) ** 2
    + Math.cos(from.lat * radians) * Math.cos(to.lat * radians)
    * Math.sin(lngDelta / 2) ** 2;

  return 2 * earthRadiusKm * Math.asin(Math.sqrt(Math.min(1, haversine)));
}

export function radiusRing(center: Point, radiusKm: number) {
  const latitude = center.lat * radians;
  const longitude = center.lng * radians;
  const angularDistance = radiusKm / earthRadiusKm;
  const vertices = 64;
  const ring = Array.from({ length: vertices }, (_, index) => {
    const bearing = (2 * Math.PI * index) / vertices;
    const lat = Math.asin(
      Math.sin(latitude) * Math.cos(angularDistance)
      + Math.cos(latitude) * Math.sin(angularDistance) * Math.cos(bearing),
    );
    const lng = longitude + Math.atan2(
      Math.sin(bearing) * Math.sin(angularDistance) * Math.cos(latitude),
      Math.cos(angularDistance) - Math.sin(latitude) * Math.sin(lat),
    );
    return [((lng / radians + 540) % 360) - 180, lat / radians];
  });

  return [...ring, ring[0]];
}

export function boundsContain(bounds: Bounds, point: Point) {
  const withinLongitude = bounds.west <= bounds.east
    ? point.lng >= bounds.west && point.lng <= bounds.east
    : point.lng >= bounds.west || point.lng <= bounds.east;

  return point.lat >= bounds.south && point.lat <= bounds.north && withinLongitude;
}

export function matchesEndurance(game: Game, filter: EnduranceFilter) {
  if (game.sportId !== filter.sport || !game.brief) return false;
  const { brief } = game;
  if (filter.sport === "cycling" && brief.cycling) {
    return matchesCyclingMetrics(brief.cycling, {
      ...(filter.distanceKm === undefined ? {} : { distanceKm: filter.distanceKm }),
      ...(filter.target === undefined ? {} : { speedMin: filter.target, speedMax: filter.target }),
    });
  }
  if (filter.sport === "running" && brief.running) {
    return matchesRunningMetrics(brief.running, {
      ...(filter.distanceKm === undefined ? {} : { distanceKm: filter.distanceKm }),
      ...(filter.target === undefined ? {} : { paceMin: filter.target, paceMax: filter.target }),
    });
  }
  if (filter.distanceKm !== undefined &&
      (brief.distance_km === undefined || brief.distance_km > filter.distanceKm)) return false;
  if (filter.target === undefined) return true;
  const [lower, upper] = filter.sport === "running"
    ? [brief.pace_min, brief.pace_max]
    : [brief.speed_min, brief.speed_max];
  return lower !== undefined && upper !== undefined && lower <= filter.target && filter.target <= upper;
}

function isTonight(startsAt: string, now: string, timeZone: string) {
  const day = new Intl.DateTimeFormat("en-CA", { timeZone, year: "numeric", month: "2-digit", day: "2-digit" });
  const starts = new Date(startsAt);
  if (day.format(starts) !== day.format(new Date(now))) return false;
  const hour = new Intl.DateTimeFormat("en-GB", { timeZone, hour: "numeric", hourCycle: "h23" });
  return Number(hour.format(starts)) >= 18;
}

export function scanGames(
  games: readonly Game[],
  area: SearchArea,
  filters: { query?:string;sportId?: string; level?: Game["level"]; endsAt?: string; tonightIn?: string; endurance?: EnduranceFilter;domain?:SportDomainFilter;criteria?:SearchCriteria;time?:GameTimeFilter;timeZone?:string },
  now: string,
): GameResult[] {
  const results: GameResult[] = [];
  const words=filters.query ? placeSearchWords(filters.query) : [];
  for (const game of games) {
    if (game.openSlots <= 0 || game.startsAt < now) continue;
    if (words.length) {
      const name=normalizePlaceName([game.title.vi,game.title.en,game.venue.name].join(" "));
      if (!words.every(word=>name.includes(word))) continue;
    }
    if (filters.sportId && game.sportId !== filters.sportId) continue;
    if (filters.level && game.level !== filters.level && game.level !== "all") continue;
    if (filters.endsAt && game.startsAt >= filters.endsAt) continue;
    if (filters.endurance && !matchesEndurance(game, filters.endurance)) continue;
    if(filters.domain&&!matchesAssessment(game.assessment,filters.domain))continue;
    const kind=filters.criteria?searchMatchKind(game,filters.criteria):undefined;if(filters.criteria&&!kind)continue;
    if(filters.time&&!matchesGameTime(game.startsAt,filters.time,new Date(now),game.timeZone??filters.timeZone??"Asia/Ho_Chi_Minh"))continue;
    if (filters.tonightIn && !isTonight(game.startsAt, now, game.timeZone ?? filters.tonightIn)) continue;

    if (area.mode === "bounds") {
      if (boundsContain(area.bounds, game.venue.point)) results.push({ game,...(kind?{skillMatch:kind}:{}) });
    } else if(area.mode==="radius") {
      const distance = distanceKm(area.center, game.venue.point);
      // Preserve inclusion at the boundary despite floating-point conversion.
      if (distance <= area.radiusKm + 1e-9) results.push({ game, distanceKm: distance,...(kind?{skillMatch:kind}:{}) });
    }
  }

  return results.sort((first, second) =>
    (first.distanceKm ?? 0) - (second.distanceKm ?? 0)
    || first.game.startsAt.localeCompare(second.game.startsAt)
    || first.game.id.localeCompare(second.game.id),
  );
}
