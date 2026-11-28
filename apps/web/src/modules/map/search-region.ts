import {z} from "zod";
import type {Bounds,Point} from "./search";
export const regionReference=z.strictObject({mode:z.literal("region"),regionId:z.string().regex(/^vn:(province|commune|familiar):[a-z0-9-]{1,40}$/),catalogVersion:z.string().min(1).max(80)});
export type SearchRegion={id:string;kind:"province"|"commune"|"familiar";label:string;parentId:string|null;parentLabel:string|null;catalogVersion:string;sourceUrl:string;point:Point;cameraBounds:Bounds;aliases?:string[]};
export const regionArea=(region:SearchRegion)=>({mode:"region" as const,regionId:region.id,catalogVersion:region.catalogVersion});
