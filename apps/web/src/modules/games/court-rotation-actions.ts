"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { mutationClient } from "@/modules/auth/guard";
import { sessionLocationsEnabled } from "@/config/session-locations";
import { courtGrouping, courtPicks, presence, seatKey } from "./court-rotation";

const version = z.string().regex(/^\d{1,10}$/).transform(Number).pipe(z.number().max(2147483647));
const metadata = z.object({
  target_game: z.string().regex(/^[a-zA-Z0-9-]{1,80}$/),
  request_id: z.uuid(), expected_revision: version, expected_version: version,
});
const operation = z.discriminatedUnion("operation", [
  metadata.extend({ operation: z.literal("presence"), seat_key: seatKey, presence }),
  metadata.extend({ operation: z.literal("start"), draft: z.string().max(8000) }),
  metadata.extend({ operation: z.literal("groups"), draft: z.string().max(12000) }),
  metadata.extend({ operation: z.enum(["finish","discard"]) }),
]);
const result = z.enum(["saved","invalid","stale","unavailable","forbidden","playing","pairs"]);
const winners = z.record(z.string().regex(/^(?:[1-9]|1[0-6])$/), z.enum(["a","b","tie"]));
export type RotationError = Exclude<z.infer<typeof result>, "saved"> | "error";

export async function updateCourtRotation(_prior: RotationError | null, form: FormData): Promise<RotationError> {
  const submitted = operation.safeParse(Object.fromEntries(form));
  if (!submitted.success) return "invalid";
  const data = submitted.data;
  let assignments = null;
  let winningSides = null;
  if (data.operation === "start" || data.operation === "groups") {
    let candidate: unknown;
    try { candidate = JSON.parse(data.draft); } catch { return "invalid"; }
    const decoded = (data.operation === "groups" ? courtGrouping : courtPicks).safeParse(candidate);
    if (!decoded.success) return "invalid";
    assignments = decoded.data;
  }
  if (data.operation === "finish") {
    const choices = [...form].filter(([key])=>key.startsWith("winner-")).map(([key,value])=>[key.slice(7),value]);
    if (choices.length) {
      const checked = winners.safeParse(Object.fromEntries(choices));
      if (!checked.success || Object.keys(checked.data).length!==choices.length) return "invalid";
      winningSides = checked.data;
    }
  }
  const client = await mutationClient();
  if (!client || !await sessionLocationsEnabled()) return "forbidden";
  const { target_game, request_id, expected_revision, expected_version } = data;
  const response = await client.rpc("sportmap_update_court_rotation_v2", {
    target_game, request_id, expected_revision, expected_version, operation: data.operation, assignments,
    winning_sides: winningSides,
    seat_key: data.operation === "presence" ? data.seat_key : null, presence: data.operation === "presence" ? data.presence : null,
  });
  const parsed = result.safeParse(response.data);
  if (response.error || !parsed.success) return "error";
  if (parsed.data !== "saved") return parsed.data;
  const path = `/games/${target_game}/court-turns`;
  revalidatePath(path);
  redirect(path + (data.operation === "groups" ? "?groups=1" : "?saved=1"));
}
