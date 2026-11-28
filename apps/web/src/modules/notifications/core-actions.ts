"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { noticeCursor } from "./pagination";
import { mutationClient } from "@/modules/auth/guard";
import { sessionEmailEnabled } from "@/config/session-email";

export async function readNotification(form: FormData) {
  const client = await mutationClient();
  const value = form.get("noticeId");
  const id = noticeCursor(typeof value === "string" ? value : undefined);
  if (!client || !id) redirect("/notifications?update=failed");
  const { error } = await client.rpc("sportmap_read_notification", { notice_id: id });
  if (error) redirect("/notifications?update=failed");
  revalidatePath("/notifications");
}

export async function saveNotificationPreferences(form: FormData) {
  const client = await mutationClient();
  if (!client) redirect("/login?next=%2Fsettings");
  const { data, error } = await client.rpc("sportmap_save_notification_preferences", {
    reminders_enabled: form.get("reminders") === "on", messages_enabled: form.get("messages") === "on",
  });
  redirect(!error && data === "saved" ? "/settings?notices=saved" : "/settings?notices=failed");
}

export async function saveSessionEmailPreference(form: FormData) {
  const client = await mutationClient();
  if (!client) redirect("/login?next=%2Fsettings");
  if (!await sessionEmailEnabled()) redirect("/settings?email=failed");
  const { data, error } = await client.rpc("sportmap_set_session_email_preference", { enabled: form.get("session_email") === "on" });
  redirect(!error && data === "saved" ? "/settings?email=saved" : "/settings?email=failed");
}

export async function unreadCount() {
  const client = await mutationClient();
  if (!client) return 0;
  const { data, error } = await client.rpc("sportmap_unread_count");
  return error || typeof data !== "number" ? 0 : Math.min(data,99);
}
