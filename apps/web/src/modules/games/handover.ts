import { z } from "zod";

export const gameHandover = z.object({
  title: z.string(), revision: z.number().int().nonnegative(), timeZone: z.string(), canOffer: z.boolean(),
  candidates: z.array(z.object({ id: z.uuid(), alias: z.string() })),
  offer: z.object({ id: z.uuid(), incoming: z.boolean(), expiresAt: z.iso.datetime({ offset: true }) }).nullable(),
});
export type GameHandover = z.infer<typeof gameHandover>;
export const gameHandoverId = z.string().regex(/^[a-zA-Z0-9-]{1,80}$/);
