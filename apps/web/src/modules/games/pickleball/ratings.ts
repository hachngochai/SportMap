import { z } from "zod";
import { duprRating, pickleballRatingTypes } from "./plan.ts";

export const pickleballRatingType = z.enum(pickleballRatingTypes);
export type PickleballRatingType = z.infer<typeof pickleballRatingType>;

export const pickleballRatings = z.array(z.object({
  rating_type: pickleballRatingType,
  value_milli: duprRating.nullable(),
  source: z.literal("player-declared"),
  schema_version: z.literal(1),
  version: z.number().int().positive(),
  updated_at: z.iso.datetime({ offset: true }),
}));

export type PickleballRating = z.infer<typeof pickleballRatings>[number];

export const pickleballPairReviews = z.array(z.object({
  pair_id: z.uuid(),
  decision: z.enum(["eligible", "rating_out_of_range", "rating_required", "rating_review_required"]),
}));
export type PickleballPairReview = z.infer<typeof pickleballPairReviews>[number]["decision"];

export function pickleballRatingPath(game?: string, type?: PickleballRatingType) {
  const query = new URLSearchParams();
  if (game) query.set("game", game);
  const search = query.size ? "?" + query.toString() : "";
  return "/account/pickleball-rating" + search + (type ? "#" + type : "");
}
