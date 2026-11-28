import { z } from "zod";

const side = z.enum(["a", "b", "reserve"]);
const seatKey = z.string().regex(/^[a-f0-9]{64}$/);
const version = z.string().regex(/^\d{1,10}$/).transform(Number).pipe(z.number().max(2147483647));
const gameKey = z.string().regex(/^[a-zA-Z0-9-]{1,80}$/);
const lineupTarget = z.object({ target_game: gameKey, expected_revision: version });
export type LineupSide = z.infer<typeof side>;
export const footballAssignments = z.record(seatKey, side);
export const footballLineupCommand = lineupTarget.extend({ expected_version: version, request_id: z.uuid() });
export const footballSideCommand = z.discriminatedUnion("operation", [
  lineupTarget.extend({ operation: z.literal("offer"), offer_key: z.uuid(), expected_version: version, member_seat: seatKey, new_side: side }),
  lineupTarget.extend({ operation: z.enum(["accept", "decline", "withdraw"]), offer_key: z.uuid() }),
]);
export const footballSideSuccess = z.enum(["offered", "accepted", "declined", "withdrawn"]);
const footballSideOffer = z.object({ id: z.uuid(), seatKey, incoming: z.boolean(), from: side, to: side });
type Assignments = z.infer<typeof footballAssignments>;
export const footballLineup = z.object({
  title: z.string(),
  canEdit: z.boolean(),
  version: z.number().int().nonnegative(),
  revision: z.number().int().nonnegative(),
  sideSize: z.number().int().positive(),
  simultaneous: z.number().int().positive(),
  moveKeys: z.array(seatKey).default([]),
  moves: z.array(footballSideOffer).default([]),
  seats: z.array(z.object({
    key: seatKey,
    player: z.string(),
    position: z.enum(["goalkeeper", "outfield"]).nullable(),
    side: side.nullable(),
    self: z.boolean(),
  })),
});
export type FootballLineup = z.infer<typeof footballLineup>;
export type FootballSideOffer = z.infer<typeof footballSideOffer>;

export function suggestFootballLineup(plan: FootballLineup, assigned: Assignments): Assignments {
  let a = 0, b = 0;
  for (const side of Object.values(assigned)) {
    if (side === "a") a++;
    if (side === "b") b++;
  }
  const remaining = plan.seats.filter(seat => !assigned[seat.key]).sort((left, right) =>
    Number(right.position === "goalkeeper") - Number(left.position === "goalkeeper"));
  const result = { ...assigned };
  for (const seat of remaining) {
    if (a + b >= plan.simultaneous || (a >= plan.sideSize && b >= plan.sideSize)) {
      result[seat.key] = "reserve";
    } else if (a <= b && a < plan.sideSize) {
      result[seat.key] = "a";
      a++;
    } else {
      result[seat.key] = "b";
      b++;
    }
  }
  return result;
}
