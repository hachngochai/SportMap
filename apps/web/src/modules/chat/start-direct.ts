"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { allowsAuthMutation, createAuthClient } from "@/modules/auth/server";

export async function startDirectChat(_previous: "failed" | "limited" | null, form: FormData): Promise<"failed" | "limited"> {
  if (!(await allowsAuthMutation())) return "failed";
  const input = z.object({ game: z.string().regex(/^[a-zA-Z0-9-]{1,80}$/).nullable(), profile: z.uuid().nullable(),
    sport: z.string().regex(/^[a-z0-9-]{1,80}$/).nullable(), request: z.uuid(),
  }).safeParse({ game: form.get("game") || null, profile: form.get("profile") || null,
    sport: form.get("sport") || null, request: form.get("requestId") });
  if (!input.success || (input.data.game === null) === (input.data.profile === null)) return "failed";
  const client = await createAuthClient({ writeCookies: true });
  if (!client || !(await client.auth.getUser()).data.user) return "failed";
  const { data, error } = await client.rpc("sportmap_start_direct_chat", {
    target_game_id: input.data.game, target_profile: input.data.profile, target_sport: input.data.sport,
    message_text: null, client_request_id: input.data.request,
  });
  if (error) return "failed";
  if ((data?.status === "opened" || data?.status === "existing") && z.uuid().safeParse(data.id).success) {
    revalidatePath("/players"); revalidatePath("/notifications");
    redirect("/players/chat/" + data.id);
  }
  return data?.status === "limited" ? "limited" : "failed";
}
