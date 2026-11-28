"use client";
import { useActionState } from "react";
import { coreVi as copy } from "@/i18n/core-vi";
import { deleteAccount, requestDeletionCode } from "./deletion-actions";

export function DeleteAccountForm() {
  const [sent, sendCode, sending] = useActionState(requestDeletionCode, null);
  const [result, remove, removing] = useActionState(deleteAccount, null);
  return (
    <div className="mt-5 grid gap-4">
      <form action={sendCode}>
        <button className="filter-button" disabled={sending || removing}>{copy.deletionCode}</button>
        {sent && sent !== "sent" && <p role="alert" className="mt-2 text-sm text-red-800">{sent === "limited" ? copy.deletionLimited : copy.failed}</p>}
      </form>
      {sent === "sent" && <form action={remove} className="grid gap-3 rounded-xl border border-slate-300 bg-white p-4">
        <p role="status" className="text-sm text-emerald-800">{copy.codeSent}</p>
        <label className="grid gap-1 text-sm font-semibold">{copy.otp}
          <input name="token" required inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]{6}" maxLength={6} className="rounded-lg border border-slate-300 bg-white px-3 py-2" />
        </label>
        <label className="grid gap-1 text-sm font-semibold">{copy.deleteWord}
          <input name="word" required pattern="DELETE" autoComplete="off" className="rounded-lg border border-slate-300 bg-white px-3 py-2" />
        </label>
        <label className="flex items-start gap-2 text-sm"><input type="checkbox" name="confirm" required className="mt-1" />{copy.deleteConfirm}</label>
        <button className="min-h-11 justify-self-start rounded-lg bg-red-800 px-4 py-2 font-semibold text-white" disabled={removing}>{copy.deleteSubmit}</button>
        {result && <p role="alert" className="text-sm text-red-800">{copy.failed}</p>}
      </form>}
    </div>
  );
}
