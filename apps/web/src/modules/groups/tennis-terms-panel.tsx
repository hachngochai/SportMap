"use client";

import { useActionState } from "react";
import { p0Vi } from "@/i18n/p0-vi";
import { tennisV5Vi } from "@/i18n/tennis-v5-vi";
import { updateTennisGroupTerms } from "./tennis-terms-action";
import { tennisFeePeriods, type TennisGroupTerms } from "./tennis-terms";

const copy = tennisV5Vi.group;
const money = new Intl.NumberFormat("vi-VN", { style: "currency", currency: "VND" });
const field = "min-h-11 w-full rounded-lg border border-slate-300 bg-white px-3 py-2";

export function TennisTermsPanel({ groupId, terms, requestId, saved }: {
  groupId: string; terms: TennisGroupTerms; requestId: string; saved: boolean;
}) {
  const [status, submit, pending] = useActionState(updateTennisGroupTerms, null);
  return <section className="my-4 grid gap-3 rounded-xl border border-slate-200 bg-white p-4">
    <h2 className="text-xl font-bold">{copy.title}</h2>
    {saved && !status && <p role="status" className="text-sm">{copy.saved}</p>}
    {terms.editable ? <form action={submit} onReset={event => event.preventDefault()} className="grid gap-3">
      <input type="hidden" name="target_group" value={groupId} />
      <input type="hidden" name="request_id" value={requestId} />
      <input type="hidden" name="expected_version" value={terms.version} />
      <label className="grid gap-1 text-sm">{copy.period}
        <select name="chosen_period" defaultValue={terms.period ?? ""} className={field}>
          <option value="">{copy.unknown}</option>
          {tennisFeePeriods.map(period => <option key={period} value={period}>{copy.periods[period]}</option>)}
        </select>
      </label>
      <label className="grid gap-1 text-sm">{copy.memberFee}
        <input name="member_price" type="number" min={0} max={2147483647} defaultValue={terms.memberFee ?? ""} className={field} />
      </label>
      <label className="grid gap-1 text-sm">{copy.dropinFee}
        <input name="dropin_price" type="number" min={0} max={5000000} defaultValue={terms.dropinFee ?? ""} className={field} />
      </label>
      <label className="grid gap-1 text-sm">{tennisV5Vi.courtTime}
        <input name="slot_duration" type="number" min={15} max={720} required defaultValue={terms.duration} className={field} />
      </label>
      <p className="text-xs text-slate-600">{copy.help}</p>
      {status && <p role="alert" className="text-sm">{copy[status]}</p>}
      <button className="primary-button justify-self-start" disabled={pending || status === "stale"}>{pending ? p0Vi.pending : copy.submit}</button>
    </form> : <div className="grid gap-2 text-sm">
      <p>{copy.memberFee} · {terms.memberFee !== null && terms.period ? money.format(terms.memberFee) + " / " + copy.periods[terms.period] : copy.unknown}</p>
      <p>{copy.dropinFee} · {terms.dropinFee === null ? copy.unknown : money.format(terms.dropinFee)}</p>
      <p>{tennisV5Vi.courtTime} · {terms.duration}</p>
    </div>}
  </section>;
}
