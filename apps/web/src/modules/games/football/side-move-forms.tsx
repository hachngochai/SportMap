"use client";

import { useActionState, useState } from "react";
import { footballLineupVi as copy } from "@/i18n/football-lineup-vi";
import { manageFootballSide } from "./lineup-action";
import type { FootballLineup, FootballSideOffer } from "./lineup";

const sides = ["a", "b", "reserve"] as const;
type MoveTarget = { gameId: string; revision: number; offerKey: string };

function MoveTargetFields({ gameId, revision, offerKey }: MoveTarget) {
  return <>
    <input type="hidden" name="target_game" value={gameId} />
    <input type="hidden" name="expected_revision" value={revision} />
    <input type="hidden" name="offer_key" value={offerKey} />
  </>;
}

export function OfferFootballSide({ plan, ...target }: MoveTarget & { plan: FootballLineup }) {
  const [state, action, pending] = useActionState(manageFootballSide, null);
  const [member, setMember] = useState("");
  const [destination, setDestination] = useState("");
  const options = plan.seats.filter(seat => plan.moveKeys.includes(seat.key));
  const currentSide = options.find(seat => seat.key === member)?.side;
  return <form action={action} className="grid gap-2">
    <MoveTargetFields {...target} />
    <input type="hidden" name="operation" value="offer" />
    <input type="hidden" name="expected_version" value={plan.version} />
    <fieldset disabled={pending} className="grid min-w-0 gap-3 sm:grid-cols-2">
      <label className="field-label min-w-0">{copy.moves.member}
        <select name="member_seat" required value={member} className="min-w-0" onChange={event => {
          const selected = event.target.value;
          setMember(selected);
          if (options.find(seat => seat.key === selected)?.side === destination) setDestination("");
        }}>
          <option value="" disabled>{copy.moves.choose}</option>
          {options.map(seat => <option value={seat.key} key={seat.key}>{seat.player}{seat.side ? ` · ${copy.groups[seat.side]}` : ""}</option>)}
        </select>
      </label>
      <label className="field-label min-w-0">{copy.moves.side}
        <select name="new_side" required value={destination} onChange={event => setDestination(event.target.value)}>
          <option value="" disabled>{copy.moves.choose}</option>
          {sides.map(side => <option value={side} key={side} disabled={side === currentSide}>{copy.groups[side]}</option>)}
        </select>
      </label>
    </fieldset>
    {state && <p role="alert" className="text-sm text-rose-800">{copy.moves.errors[state]}</p>}
    <button type="submit" className="primary-button justify-self-start" disabled={pending} aria-busy={pending}>{copy.moves.offer}</button>
  </form>;
}

export function AnswerFootballSide({ move, player, gameId, revision }: {
  move: FootballSideOffer; player?: string; gameId: string; revision: number;
}) {
  const [state, action, pending] = useActionState(manageFootballSide, null);
  return <li className="grid gap-2 rounded-lg border border-slate-200 p-3">
    <h3 className="break-words font-semibold">{move.incoming ? copy.moves.incoming : player}</h3>
    <p className="text-sm">{copy.groups[move.from]} → {copy.groups[move.to]}</p>
    <form action={action} className="grid gap-2">
      <MoveTargetFields gameId={gameId} revision={revision} offerKey={move.id} />
      <fieldset disabled={pending} className="flex min-w-0 flex-wrap gap-2" aria-busy={pending}>
        {move.incoming ? <>
          <button type="submit" name="operation" value="accept" className="primary-button">{copy.moves.accept}</button>
          <button type="submit" name="operation" value="decline" className="filter-button">{copy.moves.decline}</button>
        </> : <button type="submit" name="operation" value="withdraw" className="filter-button">{copy.moves.withdraw}</button>}
      </fieldset>
      {state && <p role="alert" className="text-sm text-rose-800">{copy.moves.errors[state]}</p>}
    </form>
  </li>;
}
