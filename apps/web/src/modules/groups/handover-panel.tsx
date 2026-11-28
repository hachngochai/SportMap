import { groupHandoverVi as copy } from "@/i18n/group-handover-vi";
import type { GroupHandover, HandoverOutcome } from "./handover";
import { updateGroupHandover } from "./handover-actions";

export function GroupHandoverPanel({ group, state, outcome }: { group: string; state: GroupHandover; outcome?: HandoverOutcome }) {
  const { offer, candidates, canOffer } = state;
  if (!offer && !(canOffer && candidates.length) && !outcome) return null;
  const success = outcome === "offered" || outcome === "saved";
  return <details id="group-handover" open={!!offer || !!outcome || undefined}
    className="my-4 scroll-mt-24 rounded-xl border border-slate-200 bg-white px-4">
    <summary className="min-h-11 cursor-pointer py-3 font-semibold">{copy.heading}</summary>
    {outcome && <p role={success ? "status" : "alert"} className={success ? "text-sm text-emerald-800" : "text-sm text-rose-800"}>{copy[outcome]}</p>}
    {offer ? <form action={updateGroupHandover} className="grid gap-2 pb-4">
      <input type="hidden" name="group" value={group} />
      <input type="hidden" name="offer" value={offer.id} />
      <p className="wrap-anywhere text-sm">{offer.incoming ? copy.incoming(offer.from) : copy.outgoing(offer.recipient)}</p>
      <p className="text-sm text-slate-600">{copy.expires} <time dateTime={offer.expiresAt}>
        {new Intl.DateTimeFormat("vi-VN", { dateStyle: "medium", timeStyle: "short", timeZone: state.timeZone }).format(new Date(offer.expiresAt))}
      </time></p>
      {offer.incoming && <p className="text-sm text-slate-700">{copy.intro}</p>}
      <div className="flex flex-wrap gap-2">
        {offer.incoming ? <>
          <button name="operation" value="accept" className="primary-button min-h-11">{copy.accept}</button>
          <button name="operation" value="decline" className="filter-button min-h-11">{copy.decline}</button>
        </> : <button name="operation" value="withdraw" className="filter-button min-h-11">{copy.withdraw}</button>}
      </div>
    </form> : canOffer && !!candidates.length && <form action={updateGroupHandover} className="grid gap-2 pb-4">
      <input type="hidden" name="group" value={group} />
      <input type="hidden" name="offer" value={crypto.randomUUID()} />
      <p className="text-sm text-slate-700">{copy.intro}</p>
      <p className="text-sm text-slate-700">{copy.oldHost}</p>
      <label className="grid gap-1 text-sm font-medium">{copy.member}
        <select name="member" required defaultValue="" className="min-h-11 w-full min-w-0 rounded-lg border border-slate-300 bg-white p-2">
          <option value="" disabled>{copy.member}</option>
          {candidates.map(item => <option key={item.id} value={item.id}>{item.alias}</option>)}
        </select>
      </label>
      <button name="operation" value="offer" className="filter-button min-h-11 justify-self-start">{copy.offer}</button>
    </form>}
  </details>;
}
