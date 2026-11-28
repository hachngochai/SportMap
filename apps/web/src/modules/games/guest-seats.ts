import { z } from "zod";
import { cyclingEntryIssues } from "./cycling/entry.ts";

export const guestPosition = z.enum(["goalkeeper", "outfield"]);
const quota = z.object({ total: z.number().int(), open: z.number().int() });
export const guestSeatList = z.object({
  revision: z.number().int().nonnegative(),
  openSlots: z.number().int().nonnegative(),
  positions: z.object({ goalkeeper: quota, outfield: quota }).nullable(),
  seats: z.array(z.object({
    id: z.uuid(),
    alias: z.string(),
    position: guestPosition.nullable(),
    state: z.enum(["held", "linked"]),
    linkExpiresAt: z.iso.datetime({ offset: true }).nullable(),
  })),
});
export type GuestSeatList = z.infer<typeof guestSeatList>;

export const guestSeatOutcome = z.enum([
  "saved", "linked", "released", "invalid", "forbidden", "unavailable", "full", "stale", "expired", "pair_active",
  "activity_group_required", "activity_group_full", "swimming_minimum_required", "error", ...cyclingEntryIssues,
]);
export type GuestSeatOutcome = z.infer<typeof guestSeatOutcome>;
