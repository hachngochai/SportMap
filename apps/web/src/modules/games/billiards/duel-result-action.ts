"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { mutationClient } from "@/modules/auth/guard";
import { sessionLocationsEnabled } from "@/config/session-locations";
import { duelResultScore } from "./duel-result";

const int = z.string().regex(/^\d{1,10}$/).transform(Number);
const version = int.pipe(z.number().int().nonnegative().max(2_147_483_647));
const submitted = z.object({
  target_game: z.string().regex(/^[a-zA-Z0-9-]{1,80}$/), request_id: z.uuid(),
  expected_revision: version, expected_version: version,
  host_score: int.pipe(duelResultScore), opponent_score: int.pipe(duelResultScore),
});
const resultStatus = z.enum(["saved", "invalid", "unavailable", "stale"]);
export type BilliardsResultError = Exclude<z.infer<typeof resultStatus>, "saved"> | "error";

export async function recordBilliardsResult(_prior: BilliardsResultError | null, form: FormData): Promise<BilliardsResultError> {
  const input = submitted.safeParse(Object.fromEntries(form));
  if (!input.success) return "invalid";
  const client = await mutationClient();
  if (!client || !(await sessionLocationsEnabled())) return "unavailable";
  const result = await client.rpc("sportmap_record_billiards_duel_result", input.data);
  const status = resultStatus.safeParse(result.data);
  if (result.error || !status.success) return "error";
  if (status.data !== "saved") return status.data;
  const path = "/games/" + input.data.target_game + "/result";
  revalidatePath(path);
  redirect(path + "?saved=1");
}
