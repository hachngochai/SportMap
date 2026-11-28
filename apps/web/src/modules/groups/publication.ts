import { z } from "zod";
import { sessionLocationSchema } from "../games/session-location.ts";

const version = z.number().int().min(0).max(2147483647);
const formVersion = z.string().regex(/^\d{1,10}$/).transform(Number).pipe(version);
const localStart = z.iso.datetime({ local: true, precision: -1 }).regex(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/);
const groupPricing = z.object({
  version: version.min(1), fee: z.number().int().min(0).max(5000000).nullable(), duration: z.number().int().min(15).max(720),
});
export const groupPublication = z.object({
  id: z.uuid(), groupId: z.uuid(), name: z.string(), sport: z.string(), venue: z.string(), venueName: z.string(),
  location: sessionLocationSchema.optional(),
  timeZone: z.string(), startsAt: localStart, version, gameId: z.string().nullable(), capacity: z.number().int().min(2).max(50),
  reserved: z.number().int().min(0).max(50), hostPlays: z.boolean(), pricing: groupPricing.nullable(),
}).transform(({ venue, location, ...publication }) => ({
  ...publication, location: location ?? { kind: "catalog" as const, venueId: venue },
}));
export type GroupPublication = z.infer<typeof groupPublication>;

const publicationCommand = z.object({
  occurrence: z.uuid(), occurrence_version: formVersion, pricing_version: formVersion.nullable(), allow_entry_reset: z.boolean(),
});
export function readGroupPublicationForm(form: FormData) {
  return publicationCommand.safeParse({
    occurrence: form.get("group_occurrence_id"), occurrence_version: form.get("group_occurrence_version"),
    pricing_version: form.get("group_pricing_version") || null, allow_entry_reset: form.get("group_allow_entry_reset") === "on",
  });
}

export function readGroupPublicationLocation(form: FormData) {
  const raw = form.get("group_location");
  if (typeof raw !== "string" || raw.length > 2048) return null;
  try {
    return sessionLocationSchema.safeParse(JSON.parse(raw));
  } catch {
    return null;
  }
}
