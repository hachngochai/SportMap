"use client";

import { KeyRound } from "lucide-react";
import { useActionState } from "react";
import { participationVi } from "@/i18n/participation-vi";
import { PasswordField } from "./password-field";
import { recoverPassword, type RecoveryState } from "./recovery-actions";

const initial: RecoveryState = { step: "email", status: "idle" };
export function RecoveryForm({ next }: { next: string }) {
  const [state, submit, pending] = useActionState(recoverPassword, initial);
  const copy = participationVi.auth;
  const resetting = state.step === "reset";
  return <form action={submit} className="mt-6 grid min-w-0 gap-4">
    <input type="hidden" name="next" value={next} />
    <input type="hidden" name="operation" value={resetting ? "reset" : "send"} />
    <fieldset disabled={pending} className="grid min-w-0 gap-4">
      <label className="grid min-w-0 gap-2 text-sm font-semibold">
        {copy.email}
        <input key={state.email ?? "email"} name="email" type="email" autoComplete="email" required maxLength={254}
          readOnly={resetting} defaultValue={state.email ?? ""}
          className="min-w-0 rounded-xl border border-slate-300 bg-white px-3.5 py-3 font-normal transition-colors focus:border-emerald-700" />
      </label>
      {resetting && <>
        <label className="grid min-w-0 gap-2 text-sm font-semibold">
          {copy.code}
          <input name="token" type="text" inputMode="numeric" autoComplete="one-time-code" required pattern="[0-9]{6}" maxLength={6}
            className="min-w-0 rounded-xl border border-slate-300 bg-white px-3.5 py-3 font-normal transition-colors focus:border-emerald-700" />
        </label>
        <PasswordField label={copy.newPassword} newPassword />
        <PasswordField name="confirm_password" label={copy.confirmPassword} newPassword />
        <p className="text-xs leading-relaxed text-slate-600">{copy.passwordHint}</p>
      </>}
      <button type="submit" className="primary-button mt-1 w-full" disabled={pending}>
        <KeyRound size={17} aria-hidden="true" />
        {pending ? copy.processing : resetting ? copy.resetPassword : copy.sendRecovery}
      </button>
    </fieldset>
    {state.status !== "idle" && <p role="status" className="text-sm text-slate-700">{copy.recoveryMessages[state.status]}</p>}
    {resetting && <a href={`/forgot-password?next=${encodeURIComponent(next)}`}
      className="text-sm font-semibold text-emerald-800">{copy.newCode}</a>}
  </form>;
}
