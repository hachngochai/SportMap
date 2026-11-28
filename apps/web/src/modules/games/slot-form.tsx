"use client";

import { p0Vi } from "@/i18n/p0-vi";
import Link from "next/link";
import { useActionState } from "react";
import { CalendarDays, Compass } from "lucide-react";
import { participationVi } from "@/i18n/participation-vi";
import { redesignVi } from "@/i18n/redesign-vi";
import { positionVi } from "@/i18n/position-vi";
import { pickleballV5Vi } from "@/i18n/pickleball-v5-vi";
import { cyclingV5Vi } from "@/i18n/cycling-v5-vi";
import { swimmingV5Vi } from "@/i18n/swimming-v5-vi";
import { PoolAdmissionFields } from "./swimming/admission-fields";
import { pairVi } from "@/i18n/pair-vi";
import { billiardsV5Vi } from "@/i18n/billiards-v5-vi";
import { activityGroupsVi } from "@/i18n/activity-groups-vi";
import { ActivityGroupSelect } from "./activity-group-choice";
import type { ActivityGroupChoice } from "./activity-groups";
import { positions, type PositionCapacity } from "./positions";
import { changeSlot } from "./slot-actions";
import { CyclingEntryFields } from "./cycling/entry-fields";
import { cyclingEntryMessages, type CyclingEntryOptions } from "./cycling/entry";

export function SlotForm({ gameId, playerId, action, revision, waitlist = false, capacity, pilotMarker, billiardsConsent, activityGroup, rideEntry, rideReviewToken, poolMinimum }: {
  gameId: string;
  playerId?: string;
  action: "request" | "withdraw" | "decide" | "claim" | "reconfirm" | "move_group";
  revision: number;
  waitlist?: boolean;
  capacity?: PositionCapacity | null;
  pilotMarker?: string;
  billiardsConsent?: boolean;
  activityGroup?: { choices: ActivityGroupChoice[]; current?: string | null };
  rideEntry?: CyclingEntryOptions;
  rideReviewToken?: string;
  poolMinimum?: number;
}) {
  const [state, submit, submitting] = useActionState(changeSlot, null);
  const copy = participationVi.slots;
  const ended = state && ["pending", "confirmed", "withdrawn", "rejected", "waitlisted", "offered", "expired", "needs_reconfirmation", "schedule_changed", "stale", "activity_group_saved", "cycling_host_pending", "cycling_review_declined"].includes(state.status);

  return (
    <form action={submit} className="mt-3">
      <input type="hidden" name="revision" value={revision} />
      <input type="hidden" name="gameId" value={gameId} />
      {pilotMarker && <input type="hidden" name="pilotMarker" value={pilotMarker} />}
      {playerId && <input type="hidden" name="playerId" value={playerId} />}
      {rideReviewToken && <input type="hidden" name="cycling_review_token" value={rideReviewToken} />}
      {!ended && action === "request" && capacity && <label className="mb-3 grid gap-1 text-sm font-semibold">
        {positionVi.select}
        <select name="position" defaultValue="" required className="min-h-11 rounded-lg border border-slate-300 bg-white p-2">
          <option value="" disabled>{positionVi.choose}</option>
          {positions.filter(position => capacity[position].total > 0).map(position =>
            <option key={position} value={position}>{positionVi.labels[position]} · {positionVi.capacity(capacity[position].open, capacity[position].total)}</option>)}
        </select>
        <span className="text-xs font-normal text-slate-600">{positionVi.chooseHint}</span>
      </label>}
      {!ended && billiardsConsent && <label className="mb-3 flex min-h-11 items-center gap-2 text-sm font-semibold">
        <input name="billiards_agree" type="checkbox" required />{billiardsV5Vi.agree}
      </label>}
      {!ended && rideEntry && <CyclingEntryFields options={rideEntry} />}
      {!ended && poolMinimum && action !== "move_group" && <PoolAdmissionFields minimum={poolMinimum} />}
      {!ended && activityGroup && <ActivityGroupSelect choices={activityGroup.choices} current={activityGroup.current} />}
      {!ended && (
        <div className="flex flex-wrap gap-2">
          {action === "decide" ? (
            <>
              <button type="submit" name="operation" value={rideReviewToken ? "approve_ride" : "approve"} className="primary-button" disabled={submitting}>
                {submitting ? p0Vi.pending : rideReviewToken ? cyclingV5Vi.entry.hostReview : copy.approve}
              </button>
              <button type="submit" name="operation" value={rideReviewToken ? "decline_ride" : "reject"} className="filter-button" disabled={submitting}>
                {submitting ? p0Vi.pending : rideReviewToken ? cyclingV5Vi.entry.hostDecline : copy.reject}
              </button>
            </>
          ) : (
            <button type="submit" name="operation" value={action} className={action === "withdraw" ? "filter-button" : "primary-button"} disabled={submitting}>
              {submitting ? p0Vi.pending : action === "request" ? (waitlist ? copy.joinWaitlist : copy.request)
                : action === "claim" ? copy.claim : action === "reconfirm" ? copy.reconfirm : action === "move_group" ? activityGroupsVi.save : copy.withdraw}
            </button>
          )}
        </div>
      )}
      {state && <p role="status" className="mt-2 text-sm text-slate-700">{
        state.status === "position_required" ? positionVi.required
          : state.status === "position_already_selected" ? positionVi.alreadySelected
          : state.status === "rating_required" ? pickleballV5Vi.ratingNeeded
          : state.status === "pair_required" ? pickleballV5Vi.pairRequired
          : state.status === "pair_release_required" ? pickleballV5Vi.pairReleaseRequired
          : state.status === "pair_confirmed_waiting" ? pairVi.status.pair_confirmed_waiting
          : state.status === "billiards_consent_required" ? billiardsV5Vi.consentRequired
          : state.status === "activity_group_required" ? activityGroupsVi.required
          : state.status === "activity_group_full" ? activityGroupsVi.full
          : state.status === "activity_group_selected" ? activityGroupsVi.selected
          : state.status === "activity_group_saved" ? activityGroupsVi.saved
          : state.status === "swimming_minimum_required" ? swimmingV5Vi.minRequired
          : state.status === "cycling_entry_required" || state.status === "cycling_bike_unavailable"
            || state.status === "cycling_review_required" || state.status === "cycling_entry_selected"
            || state.status === "cycling_host_pending" || state.status === "cycling_review_declined" ? cyclingEntryMessages[state.status]
          : copy.messages[state.status]
      }</p>}
      {state?.status === "billiards_consent_required" && !billiardsConsent && <Link prefetch={false}
        className="sm-action-link mt-1" href={"/games/" + gameId + "/join" + (action === "reconfirm" ? "?review=1" : "")}>
        {billiardsV5Vi.reviewTerms}
      </Link>}
      {(state?.status === "activity_group_required" && !activityGroup || state?.status === "cycling_entry_required" && !rideEntry
        || state?.status === "swimming_minimum_required" && !poolMinimum) && <Link prefetch={false}
        className="sm-action-link mt-1" href={"/games/" + gameId + "/join" + (action === "reconfirm" ? "?group=reconfirm" : "")}>
        {activityGroupsVi.review}
      </Link>}
      {ended && action !== "decide" && (
        <div className="mt-3 flex flex-wrap gap-2">
          <Link prefetch={false} href="/" className="sm-btn-soft">
            <Compass size={15} aria-hidden="true" />{redesignVi.create.backToExplore}
          </Link>
          <Link prefetch={false} href="/my-games" className="sm-btn-secondary">
            <CalendarDays size={15} aria-hidden="true" />{redesignVi.create.myActivity}
          </Link>
        </div>
      )}
    </form>
  );
}
