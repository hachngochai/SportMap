import { z } from "zod";
import { duprRating, pickleballProgram, pickleballRatingTypes, type PickleballPlan } from "./plan.ts";

export const pickleballSearchFilter = z.strictObject({
  ratingType: z.enum(pickleballRatingTypes).optional(),
  playerRating: duprRating.optional(),
  program: z.enum(pickleballProgram).optional(),
  acceptsNr: z.literal(true).optional(),
}).refine(filter => Boolean(filter.ratingType || filter.program || filter.acceptsNr)
  && (filter.playerRating === undefined || filter.ratingType !== undefined));

export type PickleballSearchFilter = z.infer<typeof pickleballSearchFilter>;

export function matchesPickleballPlan(plan: PickleballPlan | undefined, filter: PickleballSearchFilter) {
  if (!plan || filter.ratingType && plan.ratingType !== filter.ratingType
    || filter.program && plan.program !== filter.program || filter.acceptsNr && !plan.acceptsNr) return false;
  return filter.playerRating === undefined || !plan.teamRule
    || filter.playerRating >= plan.teamRule.minimum && filter.playerRating <= plan.teamRule.maximum;
}
