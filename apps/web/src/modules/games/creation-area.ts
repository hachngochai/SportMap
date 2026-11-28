import { z } from "zod";

const catalogId = z.string().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/).max(80);
export const creationArea = z.strictObject({ sport: catalogId.optional(), city: catalogId.optional() });
export type CreationArea = z.infer<typeof creationArea>;

export function creationAreaPath(area: CreationArea) {
  const query = new URLSearchParams();
  if (area.sport) query.set("sport", area.sport);
  if (area.city) query.set("city", area.city);
  return "/games/new" + (query.size ? "?" + query.toString() : "");
}
