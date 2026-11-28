"use client";

import { useState } from "react";
import { sessionCapacityVi as copy } from "@/i18n/session-capacity-vi";
import type { SessionCapacity } from "./session-capacity";

const field = "min-h-11 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 font-normal";

export function SessionCapacityFields({ openSlots, allocated = 0, existing, byPosition, includeGuests = false, invalid, playingLimit, suggestedRoster, guestError, simultaneousInvalid }: {
  openSlots: number;
  allocated?: number;
  existing?: SessionCapacity;
  byPosition?: boolean;
  includeGuests?: boolean;
  invalid?: boolean;
  guestError?: string;
  simultaneousInvalid?: boolean;
  playingLimit?: number;
  suggestedRoster?: { hostPlays: boolean; guests: number };
}) {
  const [hostPlays, setHostPlays] = useState(existing?.hostPlays ?? suggestedRoster?.hostPlays ?? false);
  const [maximum, setMaximum] = useState<string | undefined>(existing?.participantLimit.toString());
  const [simultaneous, setSimultaneous] = useState<string | undefined>(existing?.simultaneous.toString());
  const [guests, setGuests] = useState(String(suggestedRoster?.guests ?? 0));
  const [goalkeepers, setGoalkeepers] = useState("0");
  const [outfield, setOutfield] = useState("0");
  const outside = includeGuests ? (byPosition ? Number(goalkeepers) + Number(outfield) : Number(guests)) : 0;
  const minimum = Math.max(1, openSlots + allocated + outside + Number(hostPlays));
  const total = maximum ?? String(minimum);
  const playingMax = Math.min(Number(total), playingLimit ?? 101);
  return <fieldset className="grid gap-3 rounded-lg border border-slate-200 p-3">
    <legend className="px-1 text-sm font-semibold">{copy.heading}</legend>
    <label className="flex min-h-11 items-center gap-2 text-sm">
      <input type="checkbox" name="host_plays" checked={hostPlays} onChange={event => setHostPlays(event.target.checked)} />
      {copy.hostPlays}
    </label>
    {includeGuests && (byPosition ? <div className="grid grid-cols-2 gap-2 sm:gap-3">
      <label className="grid min-w-0 gap-1 text-sm">{copy.goalkeepers}
        <input name="guest_goalkeepers" type="number" min={0} max={100} required value={goalkeepers}
          onChange={event => setGoalkeepers(event.target.value)} className={field} />
      </label>
      <label className="grid min-w-0 gap-1 text-sm">{copy.outfield}
        <input name="guest_outfield" type="number" min={0} max={100} required value={outfield}
          onChange={event => setOutfield(event.target.value)} className={field} />
      </label>
    </div> : <label className="grid min-w-0 gap-1 text-sm">{copy.guests}
      <input name="guest_count" type="number" min={0} max={100} required value={guests}
        onChange={event => setGuests(event.target.value)} className={field}
        aria-invalid={!!guestError} aria-describedby={guestError?"guest-count-error":undefined} />
      {guestError&&<span id="guest-count-error" role="alert" className="text-sm text-red-800">{guestError}</span>}
    </label>)}
    <div className="grid grid-cols-2 gap-2 sm:gap-3">
      <label className="grid min-w-0 gap-1 text-sm">{copy.participantLimit}
        <input name="participant_limit" type="number" min={minimum} max={101} required value={total}
          onChange={event => setMaximum(event.target.value)} className={field} aria-invalid={invalid} />
      </label>
      <label className="grid min-w-0 gap-1 text-sm">{copy.simultaneous}
        <input name="simultaneous" type="number" min={1} max={playingMax} required value={simultaneous ?? String(playingMax)}
          onChange={event => setSimultaneous(event.target.value)} className={field} aria-invalid={invalid||simultaneousInvalid} />
      </label>
    </div>
    {invalid && <p role="alert" className="text-sm text-red-800">{copy.invalid}</p>}
  </fieldset>;
}
