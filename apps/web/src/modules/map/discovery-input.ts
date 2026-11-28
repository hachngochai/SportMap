import {regionReference} from "./search-region.ts";
import {validSearchText} from "./places.ts";
import { z } from "zod";
import { skillLevels } from "../games/skill-levels.ts";
import { scanRadiiKm } from "./search.ts";
import {domainFilterSchema} from "../games/sport-domain.ts";
import {timeFilterSchema} from "../games/time-domain.ts";
import {searchCriteriaSchema} from "../games/search-criteria.ts";

const longitude = z.number().min(-180).max(180);
const latitude = z.number().min(-85).max(85);
const point = z.strictObject({ lng: longitude, lat: latitude });
const bounds = z.strictObject({ west: longitude, east: longitude, south: latitude, north: latitude })
  .refine(({ west, east, south, north }) =>
    east > west && north > south,
  );
const radius = z.custom<(typeof scanRadiiKm)[number]>((value) => scanRadiiKm.some((allowed) => allowed === value));

export const searchAreaInput = z.discriminatedUnion("mode", [
  z.strictObject({ mode: z.literal("bounds"), bounds }),
  regionReference,
  z.strictObject({ mode: z.literal("radius"), center: point, radiusKm: radius }),
]);

export const enduranceInput = z.discriminatedUnion("sport", [
  z.strictObject({ sport: z.literal("running"), distanceKm: z.number().min(0.5).max(200).optional(), target: z.number().int().min(120).max(1800).optional() }),
  z.strictObject({ sport: z.literal("cycling"), distanceKm: z.number().min(1).max(1000).optional(), target: z.number().min(5).max(80).optional() }),
]).refine(value => value.distanceKm !== undefined || value.target !== undefined);

const sportIdInput = z.string().max(64).regex(/^[a-z0-9]+(-[a-z0-9]+)*$/);

export const venueDiscoveryInput = z.strictObject({
  venueId: z.string().min(1).max(160).refine(value => !/[\x00-\x1f\x7f]/.test(value)).optional(),
  cityId: z.string().regex(/^[a-z0-9-]{1,80}$/).optional(),
  area: searchAreaInput,
  sortCenter: point.optional(),
  query: z.string().trim().refine(validSearchText).optional(),
  sportId: sportIdInput.optional(),
});

export const scopedTextSearchInput = z.strictObject({
  query: z.string().trim().min(2).refine(validSearchText),
  area: searchAreaInput.optional(),
  sportId: sportIdInput.optional(),
});
export type ScopedTextSearchInput = z.infer<typeof scopedTextSearchInput>;

export const discoveryInput = venueDiscoveryInput.omit({cityId:true}).extend({
  level: z.enum(skillLevels).optional(),
  soloOnly: z.literal(true).optional(),
  waitlistOnly: z.literal(true).optional(),
  hours: z.union([z.literal(24), z.literal(48)]).optional(),
  tonight: z.literal(true).optional(),
  endurance: enduranceInput.optional(),
  domain:domainFilterSchema.optional(),
  time:timeFilterSchema.optional(),
  criteria:searchCriteriaSchema.optional(),
}).refine(value => !(value.hours && value.tonight))
  .refine(value => !(value.soloOnly && value.waitlistOnly))
  .refine(value => !value.endurance || value.endurance.sport === value.sportId)
  .refine(value=>!value.domain||value.domain.assessment.sportId===value.sportId&&!value.level&&!value.endurance)
  .refine(value=>!value.time||!value.hours&&!value.tonight)
  .refine(value=>!value.criteria||value.criteria.sportId===value.sportId&&!value.domain&&!value.level&&!value.endurance);

export type DiscoveryInput = z.infer<typeof discoveryInput>;
export type VenueDiscoveryInput = z.infer<typeof venueDiscoveryInput>;

const cursor = z.string().min(1).max(1500).regex(/^[A-Za-z0-9_-]+$/).optional();
export const discoveryPageInput = discoveryInput.safeExtend({ cursor });
export const venueDiscoveryPageInput = venueDiscoveryInput.extend({ cursor });
