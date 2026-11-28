"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { mutationClient } from "@/modules/auth/guard";

const operation = z.enum(["invite", "accept", "approve", "queue", "confirm", "reject", "cancel", "release"]);
const result = z.enum(["invited", "pending", "approved", "rejected", "cancelled",
  "queued", "offered", "pair_confirmed_waiting", "full", "conflict", "stale", "limited", "forbidden", "unavailable",
  "rating_out_of_range", "rating_required", "rating_review_required"]);

export type PairOperation = z.infer<typeof operation>;
export type PairResult = z.infer<typeof result> | "error";

export async function changeGamePair(_previous: PairResult | null, form: FormData): Promise<PairResult> {
  const input = z.object({
    target_game_id: z.string().regex(/^[a-zA-Z0-9-]{1,80}$/),
    expected_revision: z.string().regex(/^\d{1,10}$/).transform(Number).pipe(z.number().max(2147483647)),
    operation,
    target_id: z.uuid(),
  }).safeParse({
    target_game_id: form.get("gameId"),
    expected_revision: form.get("revision"),
    operation: form.get("operation"),
    target_id: form.get("target"),
  });
  if (!input.success) return "error";
  const client = await mutationClient();
  if (!client) return "forbidden";
  const action = input.data.operation;
  if (action === "release" && form.get("releaseAccepted") !== "on") return "forbidden";
  const affirmMissing = (action === "approve" || action === "queue") && form.get("reviewMissing") === "on";
  const response = action === "release" ? await client.rpc("sportmap_release_pickleball_pair", {
    target_game_id: input.data.target_game_id, expected_revision: input.data.expected_revision, target_id: input.data.target_id,
  }) : await client.rpc(affirmMissing ? "sportmap_review_pickleball_pair" : "sportmap_change_game_pair", input.data);
  const parsed = result.safeParse(response.data);
  if (response.error || !parsed.success) return "error";
  if (["invited", "pending", "queued", "offered", "pair_confirmed_waiting", "approved", "rejected", "cancelled"].includes(parsed.data)) {
    revalidatePath("/my-games");
    revalidatePath("/games/" + input.data.target_game_id);
  }
  return parsed.data;
}
