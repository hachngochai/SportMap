"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { allowsAuthMutation, createAuthClient } from "@/modules/auth/server";
import type { MessageStatus } from "./contracts";

const messageInput = z.object({
  id: z.string().regex(/^[a-zA-Z0-9-]{1,80}$/),
  message: z.string().trim().min(1).max(500),
  requestId: z.uuid(),
});

export async function sendGameMessage(_previous: MessageStatus | null, form: FormData): Promise<MessageStatus> {
  if (!(await allowsAuthMutation())) return "failed";
  const input = messageInput.safeParse({
    id: form.get("id"), message: form.get("message"), requestId: form.get("requestId"),
  });
  if (!input.success) return "failed";
  const client = await createAuthClient({ writeCookies: true });
  if (!client || !(await client.auth.getUser()).data.user) return "failed";
  const { data, error } = await client.rpc("sportmap_send_game_message", {
    target_game_id: input.data.id, message_text: input.data.message, client_request_id: input.data.requestId,
  });
  if (error) return "failed";
  if (data === "saved") revalidatePath("/games/" + input.data.id + "/chat");
  return data === "saved" || data === "limited" ? data : "failed";
}
