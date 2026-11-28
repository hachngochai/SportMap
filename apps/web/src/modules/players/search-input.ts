import {z} from "zod";
import {regionReference} from "../map/search-region.ts";
import {searchCriteriaSchema} from "../games/search-criteria.ts";
export const playerSearchArea=z.discriminatedUnion("mode",[
 z.strictObject({mode:z.literal("all")}),regionReference,
 z.strictObject({mode:z.literal("radius"),center:z.strictObject({lng:z.number().min(-180).max(180),lat:z.number().min(-85).max(85)}),radiusKm:z.union([z.literal(1),z.literal(3),z.literal(5),z.literal(10)])}),
]);
export type PlayerSearchArea=z.infer<typeof playerSearchArea>;
export const playerSearchState=z.strictObject({area:playerSearchArea,areaLabel:z.string().max(300),sport:z.string().regex(/^[a-z0-9-]{1,80}$/),criteria:searchCriteriaSchema.optional(),level:z.string().max(80),time:z.string().max(80),style:z.string().max(80),overlapOnly:z.boolean()});
export type PlayerSearchState = z.infer<typeof playerSearchState>;
