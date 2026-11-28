"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { mutationClient } from "@/modules/auth/guard";
import { sessionLocationsEnabled } from "@/config/session-locations";
import { sportDomain } from "../sport-domain";
import { billiardsFromForm } from "./plan";

const int = (min: number, max: number) => z.string().regex(/^\d{1,10}$/).transform(Number).pipe(z.number().int().min(min).max(max));
const command = z.object({
  target_game: z.string().regex(/^[0-9a-zA-Z-]{1,80}$/), expected_revision: int(0, 2147483647),
  request_id: z.uuid(), format_id: z.string(), playing: int(1, 32),
  duration: z.union([int(15, 720), z.literal("").transform(() => null)]), confirm: z.literal("on"),
});
const outcome = z.enum(["rescheduled", "unchanged", "invalid", "stale", "unavailable", "incompatible"]);
export type BilliardsWriteState = z.infer<typeof outcome> | "error";

export async function changeBilliardsPlan(_prior: BilliardsWriteState | null, form: FormData): Promise<BilliardsWriteState> {
  const input = command.safeParse(Object.fromEntries(form));
  if (!input.success) return "invalid";
  const { confirm: _confirmation, ...terms } = input.data;
  const discipline = sportDomain("billiards")?.disciplines.find(item => item.formats.some(format => format.id === terms.format_id));
  if (!discipline) return "invalid";
  const plan = billiardsFromForm(form, discipline.id);
  if (!plan.success || (plan.data.target === null && terms.duration === null)) return "invalid";
  const client = await mutationClient();
  if (!client || !(await sessionLocationsEnabled())) return "unavailable";
  const result = await client.rpc("sportmap_change_billiards_plan", { ...terms, plan: plan.data });
  if (result.error) return "error";
  if (result.data === "forbidden") return "unavailable";
  const status = outcome.safeParse(result.data);
  if (!status.success) return "error";
  if (status.data === "rescheduled") {
    revalidatePath("/games/" + terms.target_game);
    revalidatePath("/games/" + terms.target_game + "/court-turns");
    revalidatePath("/my-games");
    revalidatePath("/notifications");
  }
  return status.data;
}
