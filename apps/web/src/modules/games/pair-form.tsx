"use client";

import { p0Vi } from "@/i18n/p0-vi";
import { useActionState, useId, useState } from "react";
import { pairVi as copy } from "@/i18n/pair-vi";
import { pickleballV5Vi } from "@/i18n/pickleball-v5-vi";
import { changeGamePair, type PairOperation } from "./pair-actions";
import type { PickleballPairReview } from "./pickleball/ratings";

export type PairContact = { connection_id: string; alias: string };

export function PairForm({ gameId, revision, operations, target, contacts, pickleballReview }: {
  gameId: string;
  revision: number;
  operations: PairOperation[];
  target?: string;
  contacts?: PairContact[];
  pickleballReview?: PickleballPairReview;
}) {
  const [status, action, pending] = useActionState(changeGamePair, null);
  const [selected, setSelected] = useState("");
  const contactId = useId();
  const done = status && ["invited", "pending", "queued", "offered", "pair_confirmed_waiting", "approved", "rejected", "cancelled"].includes(status);
  const needsReview = status === "rating_review_required" || pickleballReview === "rating_review_required";

  return (
    <form action={action} onReset={event => event.preventDefault()} className="mt-3 grid gap-2">
      <input name="gameId" type="hidden" value={gameId} />
      <input name="revision" type="hidden" value={revision} />
      {target && <input name="target" type="hidden" value={target} />}
      {!done && contacts && <div className="grid gap-1 text-sm">
        <label htmlFor={contactId}>{copy.contact}</label>
        <select id={contactId} name="target" required value={selected} onChange={event => setSelected(event.target.value)}
          className="min-h-11 rounded-lg border border-slate-300 bg-white px-2">
          <option value="" disabled>{copy.choose}</option>
          {contacts.map(({ connection_id, alias }) => <option key={connection_id} value={connection_id}>{alias}</option>)}
        </select>
      </div>}
      {!done && needsReview && <label className="flex min-h-11 items-center gap-2 text-sm">
        <input type="checkbox" name="reviewMissing" />{pickleballV5Vi.reviewMissing}
      </label>}
      {!done && operations.includes("release") && <label className="flex min-h-11 items-center gap-2 text-sm">
        <input type="checkbox" name="releaseAccepted" required />{copy.releaseConfirm}
      </label>}
      {!done && !status && pickleballReview && pickleballReview !== "rating_review_required" && <p className="text-sm text-slate-700">
        {pickleballReview === "eligible" ? pickleballV5Vi.pairChecked : copy.status[pickleballReview]}
      </p>}
      {!done && <div className="flex flex-wrap gap-2">
        {operations.map(operation => (
          <button key={operation} type="submit" name="operation" value={operation}
            className={["cancel", "reject", "queue", "release"].includes(operation) ? "filter-button" : "primary-button"}
            disabled={pending}>{pending ? p0Vi.pending : copy[operation]}</button>
        ))}
      </div>}
      {status && <p className="text-sm" role="status">{copy.status[status]}</p>}
    </form>
  );
}
