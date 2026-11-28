"use client";

import { useActionState, useEffect, useState } from "react";
import { z } from "zod";
import { guestSeatVi as copy } from "@/i18n/guest-seats-vi";
import { claimGuestSeat } from "./guest-seat-actions";
import { ActivityGroupSelect } from "./activity-group-choice";
import type { ActivityGroupChoice } from "./activity-groups";
import { CyclingEntryFields } from "./cycling/entry-fields";
import type { CyclingEntryOptions } from "./cycling/entry";
import { PoolAdmissionFields } from "./swimming/admission-fields";

const tokenSchema = z.uuid();
const handoffSchema = z.object({ token: tokenSchema, expires: z.number() });

export function GuestSeatClaim({ gameId, signedIn, groups, currentGroup, rideEntry, poolMinimum }: {
  gameId: string; signedIn: boolean; groups?: ActivityGroupChoice[]; currentGroup?: string | null;
  rideEntry?: CyclingEntryOptions;
  poolMinimum?: number;
}) {
  const [state, action, pending] = useActionState(claimGuestSeat, null);
  const [token, setToken] = useState<string>();
  const [ready, setReady] = useState(false);
  const [storageFailed, setStorageFailed] = useState(false);
  const storageKey = "sportmap-guest-invite:" + gameId;
  const path = "/games/" + gameId + "/guest";
  const signIn = "/login?next=" + encodeURIComponent(path);

  useEffect(() => {
    const fromUrl = tokenSchema.safeParse(window.location.hash.slice(1));
    let current = fromUrl.data;
    if (signedIn) {
      try {
        const pending = window.sessionStorage.getItem(storageKey);
        window.sessionStorage.removeItem(storageKey);
        const saved = pending ? handoffSchema.safeParse(JSON.parse(pending)).data : undefined;
        if (!current && saved && saved.expires > Date.now()) current = saved.token;
      } catch {
        // If session storage is unavailable the original invitation link remains usable.
      }
    }
    if (fromUrl.success) window.history.replaceState(window.history.state, "", path);
    setToken(current);
    setReady(true);
  }, [signedIn, storageKey, path]);

  if (!ready) return null;
  if (!token) return <p className="mt-4 text-sm" role="status">{copy.messages.unavailable}</p>;
  if (!signedIn) {
    return <a href={signIn} className="primary-button mt-4" onClick={event => {
      try {
        window.sessionStorage.setItem(storageKey, JSON.stringify({ token, expires: Date.now() + 15 * 60_000 }));
      } catch {
        event.preventDefault();
        setStorageFailed(true);
      }
    }}>{copy.login}{storageFailed && <span role="status" className="ml-2">{copy.messages.error}</span>}</a>;
  }

  return <div className="mt-4 grid gap-3">
    <p className="text-sm">{copy.claimHelp}</p>
    {state !== "linked" && <form action={action}>
      <input name="target_game" type="hidden" value={gameId} />
      <input name="link_token" type="hidden" value={token} />
      {rideEntry && <CyclingEntryFields options={rideEntry} guest />}
      {poolMinimum && <PoolAdmissionFields minimum={poolMinimum} />}
      {!!groups?.length && <ActivityGroupSelect choices={groups} current={currentGroup} />}
      <button type="submit" disabled={pending} className="primary-button">{copy.claim}</button>
    </form>}
    {state && <p role="status" className="text-sm">{copy.messages[state]}</p>}
    {state === "linked" && <a href="/my-games" className="filter-button justify-self-start">{copy.activity}</a>}
  </div>;
}
