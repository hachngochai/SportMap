"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { allowsAuthMutation, clearBrowserSession, createRecoveryClient } from "./server";
import { signInDestination } from "./destination";

export type RecoveryState = {
  step: "email" | "reset";
  status: "idle" | "sent" | "invalid_email" | "invalid_code" | "invalid_password" | "mismatch" | "forbidden" | "limited" | "unavailable" | "retry";
  email?: string;
};
const emailSchema = z.string().trim().max(254).pipe(z.email());
const tokenSchema = z.string().trim().regex(/^\d{6}$/);
const passwordSchema = z.string().min(10).max(128).refine(value => value.trim().length > 0);

export async function recoverPassword(_previous: RecoveryState, form: FormData): Promise<RecoveryState> {
  if (!(await allowsAuthMutation())) return { step: "email", status: "forbidden" };
  const client = createRecoveryClient();
  if (!client) return { step: "email", status: "forbidden" };
  const email = emailSchema.safeParse(form.get("email"));
  if (!email.success) return { step: "email", status: "invalid_email" };
  if (form.get("operation") === "send") {
    const { error } = await client.auth.resetPasswordForEmail(email.data);
    if (error?.status === 429) return { step: "email", status: "limited", email: email.data };
    if (error && (!error.status || error.status >= 500)) return { step: "email", status: "unavailable", email: email.data };
    // Do not disclose whether the address belongs to an invited account.
    return { step: "reset", status: "sent", email: email.data };
  }
  if (form.get("operation") !== "reset") return { step: "email", status: "forbidden" };
  const failure = (status: RecoveryState["status"]): RecoveryState => ({ step: "reset", status, email: email.data });
  // Validate both password fields before consuming a single-use recovery code.
  const password = passwordSchema.safeParse(form.get("password"));
  if (!password.success) return failure("invalid_password");
  if (password.data !== form.get("confirm_password")) return failure("mismatch");
  const token = tokenSchema.safeParse(form.get("token"));
  if (!token.success) return failure("invalid_code");
  const { data, error } = await client.auth.verifyOtp({ email: email.data, token: token.data, type: "recovery" });
  if (error?.status === 429) return failure("limited");
  if (error && (!error.status || error.status >= 500)) return failure("unavailable");
  if (error || !data.session || data.user?.email?.toLowerCase() !== email.data.toLowerCase()) return failure("invalid_code");
  const updated = await client.auth.updateUser({ password: password.data });
  if (updated.error) {
    await client.auth.signOut({ scope: "local" });
    // Supabase has consumed the OTP. Start with a fresh code on retry.
    return { step: "email", status: "retry", email: email.data };
  }
  await client.auth.signOut({ scope: "global" });
  await clearBrowserSession();
  redirect("/login?password=updated&next=" + encodeURIComponent(signInDestination(form.get("next"))));
}
