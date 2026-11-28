"use client";

import { useActionState, useState } from "react";
import { p0Vi } from "@/i18n/p0-vi";
import { pickleballV5Vi as copy } from "@/i18n/pickleball-v5-vi";
import { savePickleballRating } from "./rating-action";
import type { PickleballRating, PickleballRatingType } from "./ratings";

export function PickleballRatingForm({ type, current, saved, game, requestId }: {
  type: PickleballRatingType;
  current?: PickleballRating;
  saved: boolean;
  game?: string;
  requestId: string;
}) {
  const [state, submit, pending] = useActionState(savePickleballRating, null);
  const [nr, setNr] = useState(current?.value_milli === null);
  const updated = current && new Intl.DateTimeFormat("vi-VN", { dateStyle: "medium", timeZone: "Asia/Ho_Chi_Minh" })
    .format(new Date(current.updated_at));
  return <form id={type} action={submit} onReset={event => event.preventDefault()} className="scroll-mt-4 rounded-xl border border-slate-200 bg-white p-4">
    <input type="hidden" name="type" value={type} />
    <input type="hidden" name="version" value={current?.version ?? 0} />
    <input type="hidden" name="requestId" value={requestId} />
    {game && <input type="hidden" name="game" value={game} />}
    <h2 className="font-bold">{copy.ratingTypes[type]}</h2>
    <p className="mt-1 text-sm text-slate-600">{updated ? copy.updatedRating(updated) : copy.ratingUnknown}</p>
    <label className="mt-3 grid gap-1 text-sm font-semibold">{copy.declaredValue}
      <input name="rating" inputMode="decimal" maxLength={5} disabled={nr} required={!nr}
        defaultValue={current?.value_milli ? (current.value_milli / 1000).toFixed(3) : ""}
        aria-invalid={state === "invalid"} className="min-h-11 w-full rounded-lg border border-slate-300 px-3" />
    </label>
    <label className="flex min-h-11 items-center gap-2 text-sm">
      <input type="checkbox" name="nr" checked={nr} onChange={event => setNr(event.target.checked)} />{copy.declareNr}
    </label>
    <button className="filter-button" disabled={pending}>{pending ? p0Vi.pending : copy.saveRating}</button>
    {state && <p role="alert" className="mt-2 text-sm text-rose-800">{copy.ratingMessages[state]}</p>}
    {!state && saved && <p role="status" className="mt-2 text-sm text-emerald-800">{copy.ratingMessages.saved}</p>}
  </form>;
}
