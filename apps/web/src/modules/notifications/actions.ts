"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { noticeCursor } from "./pagination";
import { allowsAuthMutation, createAuthClient } from "@/modules/auth/server";

export async function markGameNoticeRead(form: FormData) {
  if (!(await allowsAuthMutation())) return;
  const client = await createAuthClient({ writeCookies: true });
  if (!client) return;
  const value = form.get("eventId");
  const eventId = noticeCursor(typeof value === "string" ? value : undefined);
  if (!eventId) redirect("/notifications?update=failed");
  const { data: { user } } = await client.auth.getUser();
  if (!user) redirect("/login?next=%2Fnotifications");
  const { error } = await client.rpc("sportmap_read_game_inbox", { target_event_id: eventId });
  if (error) redirect("/notifications?update=failed");
  revalidatePath("/notifications");
}
