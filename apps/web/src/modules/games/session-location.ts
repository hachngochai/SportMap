import { z } from "zod";

const id = z.string().trim().min(1).max(160);
const point = z.strictObject({ lng: z.number().min(-180).max(180), lat: z.number().min(-90).max(90) });
const publicPlaceFields = {
  cityId: id,
  name: z.string().trim().min(3).max(160),
  address: z.string().trim().min(5).max(250),
  point,
  publicAcknowledged: z.literal(true),
};

export const sessionLocationSchema = z.discriminatedUnion("kind", [
  z.strictObject({ kind: z.literal("catalog"), venueId: id }),
  z.strictObject({ kind: z.literal("meeting"), ...publicPlaceFields }),
  z.strictObject({ kind: z.literal("facility"), ...publicPlaceFields }),
]);
export type SessionLocation = z.infer<typeof sessionLocationSchema>;
export type SessionLocationKind = SessionLocation["kind"];

export const storedSessionLocationSchema = z.object({
  kind: z.enum(["catalog", "meeting", "facility"]),
  venueId: id,
  cityId: id,
  name: z.string(),
  address: z.string(),
  point,
  available: z.boolean(),
});
export type StoredSessionLocation = z.infer<typeof storedSessionLocationSchema>;

export function nonCatalogLocationKind(sportId: string): "meeting" | "facility" {
  return sportId === "running" || sportId === "cycling" ? "meeting" : "facility";
}

export function parsePublicCoordinate(value: FormDataEntryValue | null) {
  if (typeof value !== "string" || !/^-?\d{1,3}([.,]\d{1,8})?$/.test(value.trim())) return NaN;
  return Number(value.trim().replace(",", "."));
}

export function parseSessionLocationForm(form: FormData) {
  const kind = form.get("location_kind") ?? "catalog";
  return sessionLocationSchema.safeParse(kind === "catalog"
    ? { kind, venueId: form.get("target_venue_id") }
    : {
        kind, cityId: form.get("location_city_id"), name: form.get("location_name"),
        address: form.get("location_address"),
        point: { lng: parsePublicCoordinate(form.get("location_lng")), lat: parsePublicCoordinate(form.get("location_lat")) },
        publicAcknowledged: form.get("location_ack") === "on",
      });
}
