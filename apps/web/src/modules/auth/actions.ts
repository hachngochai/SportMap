"use server";

import {revalidatePath} from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { allowsAuthMutation, clearBrowserSession, createAuthClient, rotateSessionBoundary } from "./server";
import { signInDestination } from "./destination";
import { destinationAfterLogin } from "@/modules/onboarding/server";

export type SignInState = {
  status: "idle" | "invalid_email" | "invalid_credentials" | "limited" | "unavailable" | "forbidden";
  email?: string;
};

const emailSchema = z.string().trim().max(254).pipe(z.email());
const passwordSchema = z.string().min(1).max(1024);

export async function signIn(_previous: SignInState, form: FormData): Promise<SignInState> {
  if (!(await allowsAuthMutation())) return { status: "forbidden" };
  const client = await createAuthClient({ writeCookies: true });
  if (!client) return { status: "forbidden" };

  const email = emailSchema.safeParse(form.get("email"));
  if (!email.success) return { status: "invalid_email" };

  const password = passwordSchema.safeParse(form.get("password"));
  if (!password.success) return { status: "invalid_credentials", email: email.data };
  const { data, error } = await client.auth.signInWithPassword({ email: email.data, password: password.data });
  if (error?.status === 429) return { status: "limited", email: email.data };
  if (error && (!error.status || error.status >= 500)) return { status: "unavailable", email: email.data };
  // Invalid email/password, unconfirmed and unknown accounts share one response.
  if (error || !data.session) return { status: "invalid_credentials", email: email.data };
  const access = await client.rpc("sportmap_account_access");
  if (access.error) {
    await client.auth.signOut({ scope: "local" }).catch(() => {});
    await clearBrowserSession();
    return { status: "unavailable", email: email.data };
  }
  await rotateSessionBoundary();
  if (access.data !== true) redirect("/account/restricted");
  redirect(await destinationAfterLogin(client, signInDestination(form.get("next"))));
}

export async function signOut() {
  if (!(await allowsAuthMutation())) return;
  const client = await createAuthClient({ writeCookies: true });
  if (!client) return;
  const { error } = await client.auth.signOut({ scope: "local" });
  if (error) redirect("/account?signout=failed");
  await rotateSessionBoundary();
  revalidatePath("/", "layout");
  redirect("/");
}
