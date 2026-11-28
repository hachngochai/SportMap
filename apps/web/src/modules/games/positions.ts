import { z } from "zod";
import { positionVi } from "../../i18n/position-vi.ts";

export const positions = ["goalkeeper", "outfield"] as const;
export type Position = (typeof positions)[number];
export type PositionCapacity = Record<Position, { total: number; open: number }>;

export const recruitmentPosition = (value: string | undefined) => positions.find(position => position === value);
export const searchableCapacity = (waitlistOnly?: boolean) => waitlistOnly ? "total" : "open";

export function positionOpenings(capacity?: PositionCapacity | null) {
  if (!capacity) return null;
  const roles = positions.flatMap(position => capacity[position].open > 0 ? [positionVi.openRole[position](capacity[position].open)] : []);
  return roles.length > 0 ? positionVi.openings(roles) : null;
}

const count = z.string().regex(/^\d{1,3}$/).transform(Number).pipe(z.number().int().min(0).max(100));
export const footballPositions = z.object({ goalkeeper: count, outfield: count })
  .refine(({ goalkeeper, outfield }) => goalkeeper + outfield > 0 && goalkeeper + outfield <= 100);
