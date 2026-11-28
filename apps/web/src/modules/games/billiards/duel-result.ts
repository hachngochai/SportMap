import { z } from "zod";

export const duelResultScore = z.number().int().min(0).max(10_000);
export const billiardsDuelResult = z.object({
  title: z.string(), revision: z.number().int().nonnegative(), version: z.number().int().nonnegative(),
  discipline: z.enum(["pool", "carom"]), target: z.number().int().positive().nullable(),
  canEdit: z.boolean(), hostScore: duelResultScore.nullable(), opponentScore: duelResultScore.nullable(),
});
export type BilliardsDuelResult = z.infer<typeof billiardsDuelResult>;
