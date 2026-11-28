"use client";

import { UserPlus } from "lucide-react";
import { useActionState } from "react";
import { participationVi } from "@/i18n/participation-vi";
import { PasswordField } from "./password-field";
import { signUp, type SignupState } from "./signup-actions";
import { SocialAuthButtons } from "./social-auth-buttons";

const initial: SignupState = { step: "details", status: "idle" };
export function SignupForm({ next }: { next: string }) {
  const [state, submit, pending] = useActionState(signUp, initial);
  const copy = participationVi.auth;
  const verifying = state.step === "verify";
  return <form action={submit} className="mt-6 grid min-w-0 gap-4">
    <input type="hidden" name="next" value={next} />
    <fieldset disabled={pending} className="grid min-w-0 gap-4">
      <label className="grid min-w-0 gap-2 text-sm font-semibold">
        {copy.email}
        <input name="email" type="email" autoComplete="email" required maxLength={254}
          key={state.email ?? "email"} defaultValue={state.email ?? ""} readOnly={verifying}
          className="min-w-0 rounded-xl border border-slate-300 bg-white px-3.5 py-3 font-normal transition-colors focus:border-emerald-700" />
      </label>
      {verifying ? <label className="grid min-w-0 gap-2 text-sm font-semibold">
        {copy.code}
        <input name="token" type="text" inputMode="numeric" autoComplete="one-time-code" required pattern="[0-9]{6}" maxLength={6}
          className="min-w-0 rounded-xl border border-slate-300 bg-white px-3.5 py-3 font-normal transition-colors focus:border-emerald-700" />
      </label> : <>
        <PasswordField label={copy.password} newPassword />
        <PasswordField name="confirm_password" label={copy.confirmPassword} newPassword />
        <p className="text-xs leading-relaxed text-slate-600">{copy.passwordHint}</p>
      </>}
      <button type="submit" name="operation" value={verifying ? "verify" : "signup"} className="primary-button mt-1 w-full">
        <UserPlus size={17} aria-hidden="true" />
        {pending ? copy.processing : verifying ? copy.confirmEmail : copy.register}
      </button>
      {verifying && <button type="submit" name="operation" value="resend" formNoValidate className="sm-action-link justify-self-start">{copy.resendSignup}</button>}
    </fieldset>
    {state.status !== "idle" && <p role="status" className="text-sm text-slate-700">{copy.signupMessages[state.status]}</p>}
    {!verifying && <SocialAuthButtons next={next} />}
    {verifying && <a href={`/register?next=${encodeURIComponent(next)}`} className="text-sm font-semibold text-emerald-800">{copy.changeSignupEmail}</a>}
  </form>;
}
