import {normalizePlaceName} from "./places.ts";
import { createHash } from "node:crypto";
import { z } from "zod";
import type { DiscoveryInput } from "./discovery-input";
import {canonicalCriteria} from "../games/search-criteria.ts";
import {recruitmentPosition} from "../games/positions.ts";

const maxAgeMs = 10 * 60_000;
const cursorFields = {
  scope: z.string().length(43),
  anchor: z.iso.datetime({ precision: 3 }),
  id: z.string().min(1).max(160).refine((id) => !id.includes("\0")),
  distanceKm: z.number().min(0).max(2_500).nullable(),
};
const cursorSchema = z.discriminatedUnion("kind", [
  z.strictObject({ ...cursorFields, kind: z.literal("games"), startsAt: z.iso.datetime({ precision: 6 }) }),
  z.strictObject({ ...cursorFields, kind: z.literal("venues"), sortName: z.string().max(320).refine((name) => !name.includes("\0")) }),
]);
export type DiscoveryCursor = z.infer<typeof cursorSchema>;
export type GamePosition = Pick<Extract<DiscoveryCursor, { kind: "games" }>, "id" | "startsAt" | "distanceKm">;
export type VenuePosition = Pick<Extract<DiscoveryCursor, { kind: "venues" }>, "id" | "sortName" | "distanceKm">;

export class InvalidDiscoveryCursor extends Error {}

export function discoveryScope(kind: DiscoveryCursor["kind"], country: string, input: DiscoveryInput&{cityId?:string;sortCenter?:{lng:number;lat:number}}, v5Locations=false) {
  const { area, sportId, level, hours, tonight, soloOnly, waitlistOnly, endurance } = input;
  const region = area.mode === "radius"
    ? [area.center.lng, area.center.lat, area.radiusKm]
    : area.mode==="region"?[area.regionId,area.catalogVersion]:[area.bounds.west, area.bounds.south, area.bounds.east, area.bounds.north];
  const fields:unknown[] = [kind, country, area.mode, region, normalizePlaceName(input.query??""),input.cityId,sportId, level, hours, tonight, soloOnly, waitlistOnly,
    endurance?.sport, endurance?.distanceKm, endurance?.target, input.venueId,
    input.domain?['domain-v1',input.domain.assessment.sportId,input.domain.assessment.disciplineId,input.domain.assessment.formatId,input.domain.assessment.requirement,input.domain.assessment.systemId,input.domain.assessment.systemVersion,input.domain.assessment.source,input.domain.assessment.min,input.domain.assessment.max,Object.entries(input.domain.assessment.metrics).sort(),Object.entries(input.domain.assessment.context).sort(),input.domain.assessment.purpose,input.domain.includeUnclassified]:null,
    input.time?['time-v1',input.time.preset,input.time.startDate,input.time.endDate,input.time.startMinute,input.time.endMinute,input.time.overnight]:null];
  if (input.sortCenter) fields.push(["sort-near", input.sortCenter.lng, input.sortCenter.lat]);
  if (v5Locations) fields.push(kind === "games" ? "session-locations-v1" : "venue-catalog-v1");
  const criteria=canonicalCriteria(input.criteria);if(criteria)fields.push(["search-v2",criteria]);
  if (v5Locations && kind === "games" && criteria?.sportId === "football" && recruitmentPosition(criteria.context?.position)) {
    fields.push("football-position-capacity-v1");
  }
  return createHash("sha256").update(JSON.stringify(fields)).digest("base64url");
}

export function writeDiscoveryCursor(cursor: DiscoveryCursor) {
  return Buffer.from(JSON.stringify(cursor)).toString("base64url");
}

export function readDiscoveryCursor<K extends DiscoveryCursor["kind"]>(
  token: string, kind: K, scope: string, mode: DiscoveryInput["area"]["mode"], now: Date, hasSortCenter = false,
): Extract<DiscoveryCursor, { kind: K }> {
  let value: unknown;
  try {
    value = JSON.parse(Buffer.from(token, "base64url").toString("utf8"));
  } catch {
    throw new InvalidDiscoveryCursor();
  }
  const parsed = cursorSchema.safeParse(value);
  const expectsDistance = mode === "radius" || hasSortCenter;
  if (!parsed.success || parsed.data.kind !== kind || parsed.data.scope !== scope
    || (parsed.data.distanceKm !== null) !== expectsDistance
    || (mode === "radius" && !hasSortCenter && parsed.data.distanceKm !== null && parsed.data.distanceKm > 11)) {
    throw new InvalidDiscoveryCursor();
  }
  const age = now.getTime() - Date.parse(parsed.data.anchor);
  if (!Number.isFinite(age) || age < -5_000 || age > maxAgeMs) throw new InvalidDiscoveryCursor();
  return parsed.data as Extract<DiscoveryCursor, { kind: K }>;
}
