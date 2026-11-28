"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { sessionLocationsEnabled } from "@/config/session-locations";
import { mutationClient } from "@/modules/auth/guard";
import { courtsFromForm } from "../court-plan";

const integer = (min: number, max: number) => z.string().regex(/^\d{1,10}$/).transform(Number).pipe(z.number().int().min(min).max(max));
const courtInput = z.object({
  target_game: z.string().regex(/^[a-zA-Z0-9-]{1,80}$/),
  request_id: z.uuid(),
  expected_revision: integer(0,2147483647),
  slot_duration: integer(15,720),
  playing: integer(1,101),
});
const update = z.enum(["rescheduled","unchanged","invalid","stale","unavailable","forbidden"]);
export type TennisCourtOutcome = z.infer<typeof update> | "error";

export async function changeTennisCourts(_prior: TennisCourtOutcome | null, form: FormData): Promise<TennisCourtOutcome> {
  const input = courtInput.safeParse(Object.fromEntries(form));
  const courts = courtsFromForm(form, "tennis");
  if (!input.success || !courts || form.get("confirm_terms") !== "on") return "invalid";
  if (!await sessionLocationsEnabled()) return "forbidden";
  const client = await mutationClient();
  if (!client) return "forbidden";
  const result = await client.rpc("sportmap_change_tennis_courts", { ...input.data, courts });
  const parsed = update.safeParse(result.data);
  if (result.error || !parsed.success) return "error";
  if (parsed.data === "rescheduled") {
    const path = "/games/" + input.data.target_game;
    revalidatePath(path);
    revalidatePath(path + "/edit");
    revalidatePath(path + "/court-turns");
    revalidatePath("/my-games");
  }
  return parsed.data;
}
