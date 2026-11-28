"use server";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { allowsAuthMutation, clearBrowserSession, createAuthClient } from "./server";

export async function requestDeletionCode(_previous: string | null, _form: FormData): Promise<"sent" | "failed" | "limited"> {
  if (!(await allowsAuthMutation())) return "failed";
  const client = await createAuthClient({ writeCookies: true });
  if (!client) return "failed";
  const { data: { user } } = await client.auth.getUser();
  if (!user?.email) return "failed";
  const { error } = await client.auth.signInWithOtp({ email: user.email, options: { shouldCreateUser: false } });
  if (error?.status === 429) return "limited";
  return error ? "failed" : "sent";
}

export async function deleteAccount(_previous: string | null, form: FormData): Promise<"failed"> {
  if (!(await allowsAuthMutation())) return "failed";
  const input = z.object({ token: z.string().regex(/^[0-9]{6}$/), word: z.literal("DELETE"), confirm: z.literal("on") }).safeParse({
    token: form.get("token"), word: form.get("word"), confirm: form.get("confirm"),
  });
  if (!input.success) return "failed";
  const client = await createAuthClient({ writeCookies: true });
  if (!client) return "failed";
  const { data: { user } } = await client.auth.getUser();
  if (!user?.email) return "failed";
  const verified = await client.auth.verifyOtp({ email: user.email, token: input.data.token, type: "email" });
  if (verified.error || verified.data.user?.id !== user.id) return "failed";
  const result = await client.rpc("sportmap_delete_my_account", { confirmation: "DELETE" });
  if (result.error || result.data !== "deleted") return "failed";
  await clearBrowserSession();
  revalidatePath("/", "layout");
  redirect("/");
}
