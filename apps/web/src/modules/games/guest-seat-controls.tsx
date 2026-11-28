"use client";

import { startTransition, useActionState, useRef, useState } from "react";
import { unstable_rethrow } from "next/navigation";
import { guestSeatVi as copy } from "@/i18n/guest-seats-vi";
import { positionVi } from "@/i18n/position-vi";
import { redesignVi } from "@/i18n/redesign-vi";
import { vi } from "@/i18n/vi";
import { UserPlus, Users } from "lucide-react";
import { manageGuestSeat, type GuestFormState } from "./guest-seat-actions";
import type { GuestSeatList } from "./guest-seats";

type Target = { gameId: string; seatId: string; revision: number };
const field = "min-h-11 w-full rounded-lg border border-slate-300 bg-white px-3 py-2";

function TargetFields({ gameId, seatId, revision }: Target) {
  return <>
    <input type="hidden" name="target_game" value={gameId} />
    <input type="hidden" name="seat_id" value={seatId} />
    <input type="hidden" name="expected_revision" value={revision} />
  </>;
}

async function submit(previous: GuestFormState | null, form: FormData): Promise<GuestFormState> {
  try { return await manageGuestSeat(previous, form); }
  catch (error) { unstable_rethrow(error); return { status: "error" }; }
}

function SeatActions({ target, existing }: { target: Target; existing: boolean }) {
  const [copyStatus, setCopyStatus] = useState<"copied" | "copyFailed" | null>(null);
  const key = useRef<string | null>(null);
  const [state, action, pending] = useActionState(async (previous: GuestFormState | null, form: FormData) => {
    const result = await submit(previous, form);
    if (result.invitePath) {
      key.current = null;
      setCopyStatus(null);
    }
    return result;
  }, null);
  const invitePath = state?.invitePath;
  return <div className="grid gap-2">
    <form onSubmit={event => {
      event.preventDefault();
      if (pending) return;
      const data = new FormData(event.currentTarget, event.nativeEvent instanceof SubmitEvent ? event.nativeEvent.submitter : undefined);
      if (data.get("operation") === "share") {
        key.current ??= crypto.randomUUID();
        data.set("link_token", key.current);
      }
      startTransition(() => action(data));
    }} className="flex flex-wrap gap-2">
      <TargetFields {...target} />
      <button name="operation" value="share" type="submit" className="filter-button" disabled={pending}>{existing ? copy.replace : copy.share}</button>
      <button name="operation" value="release" type="submit" className="filter-button" disabled={pending}>{copy.release}</button>
    </form>
    {state && <p role="status" className="text-sm">{copy.messages[state.status]}</p>}
    {invitePath && <div className="flex flex-wrap gap-2">
      <a href={invitePath} className="sm-action-link">{copy.openInvite}</a>
      <button type="button" className="filter-button" onClick={async () => {
        try {
          await navigator.clipboard.writeText(new URL(invitePath, window.location.origin).href);
          setCopyStatus("copied");
        } catch {
          setCopyStatus("copyFailed");
        }
      }}>{copy.copyInvite}</button>
      {copyStatus && <p className="text-sm" role="status">{copy[copyStatus]}</p>}
    </div>}
  </div>;
}

export function GuestSeatControls({ gameId, reservationId, guestList }: {
  gameId: string; reservationId: string; guestList: GuestSeatList;
}) {
  const [alias, setAlias] = useState("");
  const id = useRef(reservationId);
  const [state, action, pending] = useActionState(async (previous: GuestFormState | null, form: FormData) => {
    const result = await submit(previous, form);
    if (result.status === "saved") {
      setAlias("");
      id.current = crypto.randomUUID();
    }
    return result;
  }, null);
  const positions = guestList.positions;
  const heldCount = guestList.seats.filter(seat => seat.state === "held").length;
  return <div className="mt-5 grid max-w-2xl gap-4">
    <div className="sm-match-hero">
      <div className="sm-match-stats">
        <div className="sm-match-stat" data-tone="a">
          <span className="sm-match-stat-label">{vi.spots(guestList.openSlots)}</span>
          <span className="sm-match-stat-value">{guestList.openSlots}</span>
        </div>
        <div className="sm-match-stat" data-tone="b">
          <span className="sm-match-stat-label">{redesignVi.matchDay.guestHeld(heldCount)}</span>
          <span className="sm-match-stat-value">{heldCount}</span>
        </div>
      </div>
    </div>
    <form onSubmit={event => {
      event.preventDefault();
      if (pending) return;
      const data = new FormData(event.currentTarget);
      startTransition(() => action(data));
    }} className="sm-surface grid gap-3 p-4">
      <TargetFields gameId={gameId} seatId={id.current} revision={guestList.revision} />
      <input type="hidden" name="operation" value="reserve" />
      <label className="grid gap-1 text-sm font-semibold">{copy.alias}<input name="guest_alias" value={alias} onChange={event => setAlias(event.target.value)}
        className={field} maxLength={60} required /></label>
      {positions && <label className="grid gap-1 text-sm font-semibold">{copy.position}
        <select name="guest_position" className={field} required>
          <option value="">{copy.position}</option>
          {(["goalkeeper", "outfield"] as const).map(position => (
            <option key={position} value={position} disabled={!positions[position].open}>{positionVi.labels[position]}</option>
          ))}
        </select>
      </label>}
      <button type="submit" disabled={pending || !guestList.openSlots} className="primary-button justify-self-start"><UserPlus size={15} aria-hidden="true"/>{copy.reserve}</button>
      {state && <p role="status" className="text-sm">{copy.messages[state.status]}</p>}
    </form>
    {guestList.seats.length ? <section className="sm-surface grid gap-2 p-4"><h2 className="flex items-center gap-2 text-sm font-bold text-slate-900"><Users size={16} aria-hidden="true" className="text-emerald-700"/>{copy.heading}<span className="sm-count-badge">{guestList.seats.length}</span></h2><ul className="divide-y divide-slate-200">
      {guestList.seats.map(seat => <li key={seat.id} className="grid gap-2 py-3">
        <p className="font-semibold break-words">{seat.alias}</p>
        <p className="text-sm text-slate-600">{copy[seat.state]}{seat.position && " · " + positionVi.labels[seat.position]}</p>
        {seat.state === "held" && <SeatActions key={guestList.revision} target={{ gameId, seatId: seat.id, revision: guestList.revision }}
          existing={!!seat.linkExpiresAt} />}
      </li>)}</ul></section> : <p className="sm-surface p-4 text-sm text-slate-600">{copy.empty}</p>}
  </div>;
}
