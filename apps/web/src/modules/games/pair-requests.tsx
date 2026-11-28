import { OfferCountdown } from "./offer-countdown";
import Link from "next/link";
import { pairVi as copy } from "@/i18n/pair-vi";
import { pickleballV5Vi } from "@/i18n/pickleball-v5-vi";
import { vi } from "@/i18n/vi";
import { PairForm } from "./pair-form";
import type { PairOperation } from "./pair-actions";
import { pairAnchor } from "@/modules/notifications/offer-targets";
import { withNavigationSource } from "@/app/navigation";
import { WaitlistPosition, type WaitlistPositionRow } from "./waitlist-position";
import type { PickleballPairReview } from "./pickleball/ratings";

export type PairRequest = {
  id: string;
  game_id: string;
  title: string;
  status: "invited" | "pending" | "queued" | "offered" | "approved";
  confirmed_offer: boolean;
  waitlist_enabled: boolean;
  role: "host" | "partner" | "inviter";
  schedule_revision: number;
  starts_at: string;
  expires_at: string;
  time_zone: string;
  fixed_seats?: boolean;
};

const pairFormats = new Map<string, Intl.DateTimeFormat>();
function pairFormat(timeZone: string) {
  let formatter = pairFormats.get(timeZone);
  if (!formatter) {
    formatter = new Intl.DateTimeFormat("vi-VN", { dateStyle: "medium", timeStyle: "short", timeZone });
    pairFormats.set(timeZone, formatter);
  }
  return formatter;
}

export function PairRequests({ rows, positions = [], headingId = "pair-requests", reviews }: {
  rows: PairRequest[];
  positions?: WaitlistPositionRow[];
  headingId?: string;
  reviews?: ReadonlyMap<string, PickleballPairReview>;
}) {
  if (!rows.length) return null;
  return (
    <section className="mt-6" aria-labelledby={headingId}>
      <h2 id={headingId} className="text-xl font-bold">{copy.inbox}</h2>
      <ul className="mt-3 grid gap-3">
        {rows.map(row => {
          const isHost = row.role === "host";
          const offered = row.status === "offered";
          const approved = row.status === "approved";
          const operations: PairOperation[] = approved ? ["release"] : isHost ? ["reject"] : ["cancel"];
          if (isHost && row.status === "pending") {
            if (row.waitlist_enabled) operations.unshift("queue");
            operations.unshift("approve");
          }
          if (!isHost && offered && !row.confirmed_offer) operations.unshift("confirm");
          if (row.role === "partner" && row.status === "invited") operations.unshift("accept");

          const label = approved ? copy.fixedApproved : offered ? isHost ? copy.offeredHost : row.confirmed_offer ? copy.offeredConfirmed : copy.offered
            : row.status === "queued" ? copy.queued
            : isHost ? copy.host
            : row.status === "pending" ? copy.pending
            : row.role === "partner" ? copy.incoming : copy.outgoing;
          const format = pairFormat(row.time_zone);
          return (
            <li key={row.id} id={pairAnchor(row.id)} tabIndex={-1} className="scroll-mt-4 rounded-xl border border-slate-200 bg-white p-4 target:border-amber-800">
              <h3 className="font-bold">{row.title}</h3>
              <time className="text-sm" dateTime={row.starts_at}>{format.format(new Date(row.starts_at))}</time>
              <p className="mt-2 text-sm font-semibold">{label}</p>
              {row.role!=="host"&&row.status==="queued"&&<WaitlistPosition row={positions.find(position=>position.pair_id===row.id)} />}
              <p className="mt-1 text-xs text-slate-600">{approved ? copy.releaseHelp : offered ? copy.offerHelp : row.status === "queued" ? copy.queueHelp : copy.waiting}</p>
              {row.fixed_seats && row.status === "invited" && row.role === "partner" && <p className="mt-2 text-sm">{pickleballV5Vi.pairTerms}</p>}
              {!approved && <p className="mt-1 text-xs text-slate-600">
                {copy.expires} <time dateTime={row.expires_at}>{format.format(new Date(row.expires_at))}</time>
              </p>}
              <Link prefetch={false} href={withNavigationSource("/games/" + row.game_id, "activity")} className="sm-action-link mt-2">{vi.openGame}</Link>
              {offered ? <OfferCountdown expiresAt={row.expires_at}><PairForm key={row.status + String(row.confirmed_offer)} gameId={row.game_id} revision={row.schedule_revision} target={row.id} operations={operations} /></OfferCountdown> : <PairForm key={row.status + String(row.confirmed_offer)} gameId={row.game_id} revision={row.schedule_revision} target={row.id} operations={operations} pickleballReview={reviews?.get(row.id)} />}
            </li>
          );
        })}
      </ul>
    </section>
  );
}
