"use client";

import { startTransition, useActionState, useState } from "react";
import { unstable_rethrow } from "next/navigation";
import { sessionVi } from "@/i18n/session-vi";
import { sessionTermsVi as copy } from "@/i18n/session-terms-vi";
import { saveSessionTerms, type SessionTermsOutcome } from "./session-terms-actions";
import type { SessionTerms } from "./session-terms";

const field = "min-h-11 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 font-normal";
type FeeCost = SessionTerms["fee"]["cost"];

export function SessionTermsForm({ initial, revision, gameId, requestId }: {
  initial: SessionTerms; revision: number; gameId: string; requestId: string;
}) {
  const [title, setTitle] = useState(initial.title);
  const [description, setDescription] = useState(initial.description);
  const [mode, setMode] = useState<FeeCost>(initial.fee.cost);
  const [amount, setAmount] = useState(initial.fee.cost === "estimate" ? String(initial.fee.amount) : "");
  const [unit, setUnit] = useState(initial.fee.cost === "estimate" ? initial.fee.unit : "person");
  const [confirmed, setConfirmed] = useState(false);
  const [status, action, pending] = useActionState(async (previous: SessionTermsOutcome | null, form: FormData) => {
    try {
      const result = await saveSessionTerms(previous, form);
      if (result === "rescheduled") setConfirmed(false);
      return result;
    } catch (error) {
      unstable_rethrow(error);
      return "error";
    }
  }, null);
  const priceChanged = mode !== initial.fee.cost
    || (mode === "estimate" && initial.fee.cost === "estimate" && (Number(amount) !== initial.fee.amount || unit !== initial.fee.unit));
  function changeMode(value: string) {
    if (value === "unknown" || value === "free" || value === "shared" || value === "estimate") {
      setConfirmed(false);
      setMode(value);
    }
  }
  return <details className="mt-6 max-w-3xl border-t border-slate-200 pt-3">
    <summary className="min-h-11 cursor-pointer py-2 font-semibold">{copy.heading}</summary>
    <form className="mt-3 grid gap-3" onSubmit={event => {
      event.preventDefault();
      if (pending) return;
      const form = new FormData(event.currentTarget);
      startTransition(() => action(form));
    }}>
      <input type="hidden" name="target_game" value={gameId} />
      <input type="hidden" name="expected_revision" value={revision} />
      <input type="hidden" name="request_id" value={requestId} />
      <input type="hidden" name="expected_terms" value={JSON.stringify(initial)} />
      <label className="grid gap-1 text-sm font-semibold">{copy.title}
        <input name="title" className={field} value={title} onChange={event => setTitle(event.target.value)} required minLength={3} maxLength={96} />
      </label>
      <label className="grid gap-1 text-sm font-semibold">{copy.description}
        <textarea name="description" className={field} rows={3} value={description} onChange={event => setDescription(event.target.value)} maxLength={500} />
      </label>
      <label className="grid gap-1 text-sm font-semibold">{sessionVi.cost}
        <select name="fee" className={field} value={mode} onChange={event => changeMode(event.target.value)}>
          {Object.entries(sessionVi.costs).map(([value,label]) => <option key={value} value={value}>{label}</option>)}
        </select>
      </label>
      {mode === "estimate" && <div className="grid grid-cols-2 gap-2">
        <label className="grid min-w-0 gap-1 text-sm">{sessionVi.amount}
          <input type="number" name="amount" className={field} min={1} max={5000000} required value={amount} onChange={event => {
            setConfirmed(false);
            setAmount(event.target.value);
          }} />
        </label>
        <label className="grid min-w-0 gap-1 text-sm">{sessionVi.unit}
          <select name="unit" className={field} value={unit} onChange={event => {
            setConfirmed(false);
            setUnit(event.target.value === "session" ? "session" : "person");
          }}>
            <option value="person">{sessionVi.perPerson}</option><option value="session">{sessionVi.perSession}</option>
          </select>
        </label>
      </div>}
      {priceChanged && <label className="flex min-h-11 items-center gap-2 text-sm">
        <input type="checkbox" required name="confirm_fee" checked={confirmed} onChange={event => setConfirmed(event.target.checked)} />
        {copy.confirmFee}
      </label>}
      <button type="submit" className="primary-button justify-self-start" disabled={pending || status === "stale"}>{copy.submit}</button>
      {status && <p role="status" className="text-sm">{copy.messages[status]}</p>}
    </form>
  </details>;
}
