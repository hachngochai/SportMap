import { z } from "zod";

const member = z.object({ id: z.uuid(), alias: z.string() });
export const groupHandover = z.object({
  canOffer: z.boolean(), timeZone: z.string(), candidates: z.array(member),
  offer: z.object({ id: z.uuid(), recipient: z.string(), from: z.string(), incoming: z.boolean(),
    expiresAt: z.iso.datetime({ offset: true }) }).nullable(),
});
export type GroupHandover = z.infer<typeof groupHandover>;
export const handoverOutcome = z.enum(["offered", "saved", "pending", "stale", "invalid", "unavailable", "error"]);
export type HandoverOutcome = z.infer<typeof handoverOutcome>;

export const handoverCommand = z.discriminatedUnion("operation", [
  z.object({ operation: z.literal("offer"), offer: z.uuid(), member: z.uuid() }),
  z.object({ operation: z.enum(["accept", "decline", "withdraw"]), offer: z.uuid() }),
]);
