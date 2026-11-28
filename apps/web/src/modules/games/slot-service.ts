import "server-only";

import type { Position } from "./positions";
import type { GameState } from "./public-game";
import type { createAuthClient } from "@/modules/auth/server";
import type { WaitlistPositionRow } from "./waitlist-position";

type AuthClient = NonNullable<Awaited<ReturnType<typeof createAuthClient>>>;
export type SlotStatus = "pending" | "confirmed" | "rejected" | "withdrawn" | "waitlisted" | "offered" | "expired" | "needs_reconfirmation" | "schedule_changed";

type SlotRow = {
  game_id: string; title: string; starts_at: string; status: SlotStatus | "cancelled";
  schedule_revision: number; venue: string | null; time_zone: string; reconfirm_by: string | null;
};
type HostQueueRow = Pick<SlotRow, "game_id" | "title" | "status" | "schedule_revision"> & { player_id: string; recruitment_position: Position | null };
type HostedGame = { game_id: string; title: string; starts_at: string; time_zone: string; open_slots: number; state: GameState; is_public: boolean; can_edit: boolean };

export async function loadSlots(client: AuthClient) {
  const [mine, hosted, games, offers, positions] = await Promise.all([
    client.rpc("sportmap_my_slots"),
    client.rpc("sportmap_host_queue_v2"),
    client.rpc("sportmap_hosted_games"),
    client.rpc("sportmap_my_waitlist_offers"),
    client.rpc("sportmap_my_waitlist_positions"),
  ]);
  if (mine.error || hosted.error || games.error || offers.error) return null;

  return {
    positions: positions.error ? [] : (positions.data ?? []) as WaitlistPositionRow[],
    mine: mine.data as SlotRow[], hosted: hosted.data as HostQueueRow[], games: games.data as HostedGame[],
    offers: new Map((offers.data as { game_id: string; expires_at: string; time_zone: string }[]).map((offer) => [offer.game_id, offer])),
  };
}
