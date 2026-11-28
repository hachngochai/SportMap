"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { sessionLocationsEnabled } from "@/config/session-locations";
import { mutationClient } from "@/modules/auth/guard";

const report = z.object({
  target_game: z.string().regex(/^[a-zA-Z0-9-]{1,80}$/),
  expected_revision: z.string().regex(/^\d{1,10}$/).transform(Number).pipe(z.number().max(2147483647)),
});

export async function reportActivityDeparture(form: FormData) {
  const input = report.safeParse(Object.fromEntries(form));
  const client = await mutationClient();
  if (!input.success || !client || !await sessionLocationsEnabled()) redirect("/my-games");
  const result = await client.rpc("sportmap_report_activity_departure", input.data);
  const path = "/games/" + input.data.target_game + "/attendance";
  if (result.error || result.data !== "saved") redirect(path + "?departure=error");
  revalidatePath("/games/" + input.data.target_game);
  revalidatePath("/notifications");
  redirect(path + "?departure=saved");
}
