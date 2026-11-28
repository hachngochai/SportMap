"use client";

import { useActionState, useEffect, useState } from "react";
import { signInDestination } from "./destination";
import { participationVi } from "@/i18n/participation-vi";
import { signIn, type SignInState } from "./actions";
import { LogIn } from "lucide-react";
import Link from "next/link";
import { PasswordField } from "./password-field";
import { SocialAuthButtons } from "./social-auth-buttons";

const initial: SignInState = { status: "idle" };
export function SignInForm({ next }: { next: string }) {
  const [destination, setDestination] = useState(next);
  useEffect(() => {
    if (next === "/my-games" && window.location.hash) setDestination(signInDestination(next + window.location.hash));
  }, [next]);
  const [state, submit, pending] = useActionState(signIn, initial);
  const copy = participationVi.auth;
  const message = state.status === "idle" ? null : copy.messages[state.status];

  return (
    <form action={submit} className="mt-6 grid gap-4">
      <input type="hidden" name="next" value={destination} />
      <fieldset disabled={pending} className="grid min-w-0 gap-4">
      <label className="grid gap-2 text-sm font-semibold">
        {copy.email}
        <input name="email" type="email" autoComplete="username" required maxLength={254}
          key={state.email ?? "email"} defaultValue={state.email ?? ""}
          className="min-w-0 rounded-xl border border-slate-300 bg-white px-3.5 py-3 font-normal transition-colors focus:border-emerald-700" />
      </label>
      <PasswordField label={copy.password} />
      <button type="submit" className="primary-button mt-1 w-full" disabled={pending}>
        <LogIn size={17} aria-hidden="true" />
        {pending ? copy.signingIn : copy.verify}
      </button>
      </fieldset>
      {message && <p role="status" className="text-sm text-slate-700">{message}</p>}
      <SocialAuthButtons next={destination} />
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 border-t border-slate-200 pt-3">
        <Link prefetch={false} href={`/forgot-password?next=${encodeURIComponent(destination)}`} className="inline-flex min-h-11 items-center text-sm font-semibold text-emerald-800 hover:underline">{copy.forgotPassword}</Link>
        <Link prefetch={false} href={`/register?next=${encodeURIComponent(destination)}`} className="inline-flex min-h-11 items-center text-sm font-semibold text-emerald-800 hover:underline">{copy.registerLink}</Link>
      </div>
      <p className="text-xs leading-relaxed text-slate-600">{copy.firstPassword}</p>
    </form>
  );
}
