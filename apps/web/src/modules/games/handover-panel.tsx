import Link from "next/link";
import { gameHandoverVi as copy } from "@/i18n/game-handover-vi";
import { participationVi } from "@/i18n/participation-vi";
import type { HandoverOutcome } from "@/modules/groups/handover";
import { updateGameHandover } from "./handover-actions";
import type { GameHandover } from "./handover";

export function GameHandoverPanel({ game, state, result }: { game: string; state: GameHandover; result?: HandoverOutcome }) {
  const { offer, revision, canOffer, candidates } = state;
  const succeeded = result === "saved" || result === "offered";
  return <section className="mt-4 grid max-w-xl gap-3 rounded-xl border border-slate-200 bg-white p-4">
    {result && <p role={succeeded ? "status" : "alert"} className={succeeded ? "text-sm text-emerald-800" : "text-sm text-rose-800"}>{copy[result]}</p>}
    {offer ? <>
      <p className="font-semibold">{offer.incoming ? copy.incoming : copy.sent}</p>
      <p className="text-sm">{copy.expires} <time dateTime={offer.expiresAt}>
        {new Intl.DateTimeFormat("vi-VN", { dateStyle: "medium", timeStyle: "short", timeZone: state.timeZone }).format(new Date(offer.expiresAt))}
      </time></p>
      {offer.incoming && <><p className="text-sm">{copy.note}</p><p className="text-sm text-slate-700">{copy.groupTime}</p></>}
      <form action={updateGameHandover} className="flex flex-wrap gap-2">
        <input type="hidden" name="game" value={game} />
        <input type="hidden" name="revision" value={revision} />
        <input type="hidden" name="offer" value={offer.id} />
        {offer.incoming ? <>
          <button name="operation" value="accept" className="primary-button min-h-11">{copy.accept}</button>
          <button name="operation" value="decline" className="filter-button min-h-11">{copy.decline}</button>
        </> : <button name="operation" value="withdraw" className="filter-button min-h-11">{copy.withdraw}</button>}
      </form>
    </> : canOffer && candidates.length ? <form action={updateGameHandover} className="grid gap-3">
      <input type="hidden" name="game" value={game} />
      <input type="hidden" name="revision" value={revision} />
      <input type="hidden" name="offer" value={crypto.randomUUID()} />
      <p className="text-sm">{copy.note}</p>
      <label className="grid gap-1 text-sm font-semibold" htmlFor="host-recipient">{copy.choose}
        <select id="host-recipient" name="member" required defaultValue="" className="min-h-11 w-full min-w-0 rounded-lg border border-slate-300 bg-white p-2">
          <option value="" disabled>{copy.placeholder}</option>
          {candidates.map(candidate => <option key={candidate.id} value={candidate.id}>{candidate.alias}</option>)}
        </select>
      </label>
      <button name="operation" value="offer" className="primary-button min-h-11 justify-self-start">{copy.offer}</button>
    </form> : <p className="text-sm">{canOffer ? copy.noCandidates : copy.closed}</p>}
    <Link href="/my-games" prefetch={false} className="sm-action-link min-h-11 justify-self-start">{participationVi.slots.myGames}</Link>
  </section>;
}
