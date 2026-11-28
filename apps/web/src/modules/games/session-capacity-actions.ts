"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { sessionLocationsEnabled } from "@/config/session-locations";
import { mutationClient } from "@/modules/auth/guard";
import { capacityFromForm } from "./session-capacity";

const outcome = z.enum(["rescheduled", "unchanged", "stale", "unavailable", "forbidden", "invalid_capacity", "error"]);
export type CapacityOutcome = z.infer<typeof outcome>;

export async function changeSessionCapacity(_state: CapacityOutcome | null, form: FormData): Promise<CapacityOutcome> {
  const args = z.object({
    target_game: z.string().regex(/^[a-zA-Z0-9-]{1,80}$/),
    request_id: z.uuid(),
    expected_revision: z.string().regex(/^\d{1,10}$/).transform(Number).pipe(z.number().max(2147483647)),
    confirm: z.literal("on"),
  }).safeParse(Object.fromEntries(form));
  const capacity = capacityFromForm(form);
  if (!args.success || !capacity.success) return "invalid_capacity";
  const client = await mutationClient();
  if (!client || !await sessionLocationsEnabled()) return "forbidden";
  const { confirm: _confirm, ...target } = args.data;
  const response = await client.rpc("sportmap_update_session_capacity", { ...target, capacity: capacity.data });
  if (response.error?.code === "23514") return "invalid_capacity";
  const result = outcome.safeParse(response.data);
  if (response.error || !result.success) return "error";
  if (result.data === "rescheduled") {
    revalidatePath("/games/" + target.target_game);
    revalidatePath("/games/" + target.target_game + "/guests");
    revalidatePath("/my-games");
  }
  return result.data;
}
