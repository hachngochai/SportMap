import "server-only";
import type { NoticePage } from "./pagination";

import { readCountryConfig } from "@/config/country-flags";
import type { createAuthClient } from "@/modules/auth/server";
import type { notificationVi } from "@/i18n/notification-vi";
import { activeOfferTargets, type WaitlistOffer } from "./offer-targets";
import type { PairRequest } from "@/modules/games/pair-requests";

export async function inboxEnabled() {
  return (await readCountryConfig()).gameInboxEnabled === true;
}

export type GameNotice = {
  event_id: string;
  game_id: string | null;
  title: string;
  kind: keyof typeof notificationVi.kinds;
  occurred_at: string;
  time_zone: string;
  is_read: boolean;
};

export async function loadInbox(client: NonNullable<Awaited<ReturnType<typeof createAuthClient>>>) {
  const { data, error } = await client.rpc("sportmap_my_game_inbox");
  return error ? null : data as GameNotice[];
}

export async function loadInboxPage(client: NonNullable<Awaited<ReturnType<typeof createAuthClient>>>, before: string | null) {
  const { data, error } = await client.rpc("sportmap_game_inbox_page", { before_event: before });
  return error ? null : data as NoticePage<GameNotice>;
}

export async function loadInboxOfferTargets(client: NonNullable<Awaited<ReturnType<typeof createAuthClient>>>) {
  const [solo, pairs] = await Promise.all([
    client.rpc("sportmap_my_waitlist_offers"),
    client.rpc("sportmap_my_game_pairs_v2"),
  ]);
  if (solo.error || pairs.error) return null;
  return activeOfferTargets((solo.data ?? []) as WaitlistOffer[], (pairs.data ?? []) as PairRequest[], Date.now());
}
