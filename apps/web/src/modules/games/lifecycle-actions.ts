"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { allowsAuthMutation, createAuthClient } from "@/modules/auth/server";
import { cancellationReasons } from "./lifecycle";

const cancellationInput = z.object({
  gameId: z.string().regex(/^[a-zA-Z0-9-]{1,80}$/),
  reason: z.enum(cancellationReasons),
  confirm: z.literal("on"),
});
const cancellationStatus = z.enum(["cancelled", "invalid", "forbidden", "unavailable"]);

export type CancellationStatus = z.infer<typeof cancellationStatus> | "error";

export async function cancelGame(_previous: CancellationStatus | null, form: FormData): Promise<CancellationStatus> {
  if (!(await allowsAuthMutation())) return "forbidden";
  const client = await createAuthClient({ writeCookies: true });
  if (!client) return "forbidden";

  const input = cancellationInput.safeParse({
    gameId: form.get("gameId"), reason: form.get("reason"), confirm: form.get("confirm"),
  });
  if (!input.success) return "invalid";

  const { data: { user } } = await client.auth.getUser();
  if (!user) return "forbidden";

  const result = await client.rpc("sportmap_cancel_game", { target_game_id: input.data.gameId, reason: input.data.reason });
  const status = cancellationStatus.safeParse(result.data);
  if (result.error || !status.success) return "error";
  if (status.data === "cancelled") {
    revalidatePath("/my-games");
    revalidatePath("/games/" + input.data.gameId);
    revalidatePath("/");
  }
  return status.data;
}
