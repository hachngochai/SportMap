"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { mutationClient } from "@/modules/auth/guard";
import { sessionLocationsEnabled } from "@/config/session-locations";
import { cyclingFromForm, cyclingMatchesFormat, rideFormat } from "./plan";

const command = z.object({
  target_game: z.string().regex(/^[a-zA-Z0-9-]{1,80}$/),
  expected_revision: z.string().regex(/^\d{1,10}$/).transform(Number).pipe(z.number().max(2147483647)),
  request_id: z.uuid(), ride_format: rideFormat, confirm: z.literal("on"),
});
const outcome = z.enum(["rescheduled", "unchanged", "full", "stale", "unavailable", "invalid"]);
export type CyclingPlanStatus = z.infer<typeof outcome> | "error";

export async function changeCyclingPlan(_previous: CyclingPlanStatus | null, form: FormData): Promise<CyclingPlanStatus> {
  const request = command.safeParse(Object.fromEntries(form));
  const plan = cyclingFromForm(form);
  if (!request.success || !plan.success || !cyclingMatchesFormat(plan.data, request.data.ride_format)) return "invalid";
  const client = await mutationClient();
  if (!client || !await sessionLocationsEnabled()) return "unavailable";
  const { confirm: _confirm, ride_format, ...parameters } = request.data;
  const result = await client.rpc("sportmap_change_cycling_plan", { ...parameters, format_id: ride_format, plan: plan.data });
  const status = outcome.safeParse(result.data);
  if (result.error || !status.success) return "error";
  if (status.data === "rescheduled") {
    revalidatePath("/games/" + parameters.target_game);
    revalidatePath("/my-games");
    revalidatePath("/notifications");
  }
  return status.data;
}
