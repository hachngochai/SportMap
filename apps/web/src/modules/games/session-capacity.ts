import { z } from "zod";

const maximum = 101;
const participants = z.number().int().min(1).max(maximum);
export const sessionCapacitySchema = z.strictObject({
  participantLimit: participants,
  simultaneous: participants,
  hostPlays: z.boolean(),
}).refine(({ participantLimit, simultaneous }) => simultaneous <= participantLimit);
export type SessionCapacity = z.infer<typeof sessionCapacitySchema>;

function count(input: FormDataEntryValue | null, absent: number) {
  if (input === null) return absent;
  return typeof input === "string" && /^\d{1,3}$/.test(input) ? Number(input) : NaN;
}

export function capacityFromForm(form: FormData) {
  return sessionCapacitySchema.safeParse({
    participantLimit: count(form.get("participant_limit"), NaN),
    simultaneous: count(form.get("simultaneous"), NaN),
    hostPlays: form.get("host_plays") === "on",
  });
}

export function initialGuestPositions(form: FormData, byPosition: boolean) {
  const types = byPosition
    ? [["guest_goalkeepers", "goalkeeper"], ["guest_outfield", "outfield"]] as const
    : [["guest_count", null]] as const;
  const entries = types.map(([key, position]) => ({ position, quantity: count(form.get(key), 0) }));
  if (entries.some(({ quantity }) => !Number.isInteger(quantity) || quantity < 0 || quantity >= maximum)) return null;
  return entries.flatMap(({ position, quantity }) => Array.from({ length: quantity }, () => position));
}

export const managedCapacitySchema = z.object({
  plan: sessionCapacitySchema.nullable(),
  allocated: z.number().int().nonnegative(),
  openSlots: z.number().int().nonnegative(),
  revision: z.number().int().nonnegative(),
});

export type ManagedCapacity = z.infer<typeof managedCapacitySchema>;
