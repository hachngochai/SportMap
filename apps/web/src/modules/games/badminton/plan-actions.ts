"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { mutationClient } from "@/modules/auth/guard";
import { sessionLocationsEnabled } from "@/config/session-locations";
import { badmintonFromForm } from "./plan";

const outcome = z.enum(["rescheduled", "unchanged", "forbidden", "stale", "unavailable", "invalid", "error"]);
export type BadmintonPlanOutcome = z.infer<typeof outcome>;

export async function saveBadmintonPlan(_state: BadmintonPlanOutcome | null, form: FormData): Promise<BadmintonPlanOutcome> {
  const facts = z.object({
    target_game: z.string().regex(/^[a-zA-Z0-9-]{1,80}$/),
    request_id: z.uuid(),
    expected_revision: z.string().regex(/^\d{1,10}$/).transform(Number).pipe(z.number().max(2147483647)),
    format: z.enum(["singles", "doubles"]),
    playing: z.string().regex(/^\d{1,3}$/).transform(Number).pipe(z.number().min(1).max(64)),
    confirm: z.literal("on"),
  }).safeParse(Object.fromEntries(form));
  if (!facts.success) return "invalid";
  const { format, confirm: _confirm, ...args } = facts.data;
  const plan = badmintonFromForm(form, format);
  if (!plan) return "invalid";
  const client = await mutationClient();
  if (!client || !await sessionLocationsEnabled()) return "forbidden";
  const result = await client.rpc("sportmap_change_badminton_plan", { ...args, plan });
  const status = outcome.safeParse(result.data);
  if (result.error || !status.success) return "error";
  if (status.data === "rescheduled") {
    revalidatePath("/games/" + args.target_game);
    revalidatePath("/games/" + args.target_game + "/edit");
    revalidatePath("/games/" + args.target_game + "/guests");
    revalidatePath("/my-games");
  }
  return status.data;
}
