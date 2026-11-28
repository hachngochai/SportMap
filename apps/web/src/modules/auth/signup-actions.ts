"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { allowsAuthMutation, createRecoveryClient } from "./server";
import { signInDestination } from "./destination";

export type SignupState = {
  step: "details" | "verify";
  status: "idle" | "sent" | "invalid_email" | "invalid_password" | "mismatch" | "invalid_code" | "limited" | "unavailable" | "forbidden";
  email?: string;
};
const emailSchema = z.string().trim().max(254).pipe(z.email());
const passwordSchema = z.string().min(10).max(128).refine(value => value.trim().length > 0);

export async function signUp(_previous: SignupState, form: FormData): Promise<SignupState> {
  if (!(await allowsAuthMutation())) return { step: "details", status: "forbidden" };
  const client = createRecoveryClient();
  if (!client) return { step: "details", status: "forbidden" };
  const email = emailSchema.safeParse(form.get("email"));
  if (!email.success) return { step: "details", status: "invalid_email" };
  const operation = form.get("operation");
  const step = operation === "verify" || operation === "resend" ? "verify" : "details";
  const failure = (status: SignupState["status"]): SignupState => ({ step, status, email: email.data });
  if (operation === "verify") {
    const token = z.string().trim().regex(/^\d{6}$/).safeParse(form.get("token"));
    if (!token.success) return failure("invalid_code");
    const { data, error } = await client.auth.verifyOtp({ email: email.data, token: token.data, type: "signup" });
    if (error?.status === 429) return failure("limited");
    if (error && (!error.status || error.status >= 500)) return failure("unavailable");
    if (error || !data.session || data.user?.email?.toLowerCase() !== email.data.toLowerCase()) return failure("invalid_code");
    await client.auth.signOut({ scope: "local" });
    redirect("/login?registered=1&next=" + encodeURIComponent(signInDestination(form.get("next"))));
  }
  if (operation !== "signup" && operation !== "resend") return failure("forbidden");
  let error;
  if (operation === "resend") {
    ({ error } = await client.auth.resend({ type: "signup", email: email.data }));
  } else {
    const password = passwordSchema.safeParse(form.get("password"));
    if (!password.success) return failure("invalid_password");
    if (password.data !== form.get("confirm_password")) return failure("mismatch");
    ({ error } = await client.auth.signUp({ email: email.data, password: password.data }));
  }
  if (error?.status === 429) return failure("limited");
  if (error && (!error.status || error.status >= 500 || error.code === "signup_disabled")) return failure("unavailable");
  if (error?.code === "weak_password") return failure("invalid_password");
  // Existing addresses receive the same confirmation step as new accounts.
  return { step: "verify", status: "sent", email: email.data };
}
