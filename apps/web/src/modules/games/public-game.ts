import "server-only";

import { sql } from "drizzle-orm";
import { cache } from "react";
import { getDatabase } from "@/db/client";
import type { SessionCapacity } from "./session-capacity";
import type { SessionLocationKind } from "./session-location";
import type { Point } from "@/modules/map/search";
import type { Game, GameChoice } from "./contracts";
import type { PositionCapacity } from "./positions";
import type { CancellationReason } from "./lifecycle";
import {aaEnabled} from "@/config/aa";

export type GameState = "open" | "full" | "closed" | "started" | "cancelled";

export type PublicGame = {
  facts:{address:string;sport_name:string;has_host:boolean;location_kind?:SessionLocationKind;location_point?:Point;capacity?:SessionCapacity|null;google_maps_cid?:string};
  assessment:import("./sport-domain").SportAssessment|null;
  positions: PositionCapacity | null;
  sport_id: string | null;
  brief: import("./session-brief").SessionBrief;
  title: string;
  schedule_revision: number;
  venue: string;
  city: string;
  time_zone: string;
  starts_at: string;
  open_slots: number;
  level: Game["level"];
  choices: GameChoice[];
  description: string;
  state: GameState;
  accepts_requests: boolean;
  cancellation_reason: CancellationReason | null;
};

export const loadPublicGame = cache(async (id: string) => {
  if (process.env.DISCOVERY_SOURCE !== "database" || !/^[a-zA-Z0-9-]{1,80}$/.test(id)) return null;
  const aa=await aaEnabled();
  const [game] = await getDatabase().execute<PublicGame>(sql`select p.*,${aa?sql`sportmap.public_game_domain(${id})`:sql`null::jsonb`} as assessment,sportmap.public_game_brief(${id}) as brief, sportmap.public_position_capacity(${id}) as positions, sportmap.public_game_sport(${id}) as sport_id,sportmap.public_game_facts(${id}) as facts from sportmap.public_game(${id}) p`);
  return game ?? null;
});

export function publicCoversEnabled() {
  return process.env.SPORTMAP_GAME_COVER_ENABLED === "true" && process.env.SPORTMAP_PUBLIC_GAME_COVER_ENABLED === "true";
}

export const loadPublicCover = cache(async (id: string) => {
  if (!publicCoversEnabled() || process.env.DISCOVERY_SOURCE !== "database" || !/^[a-zA-Z0-9-]{1,80}$/.test(id)) return null;
  const [cover] = await getDatabase().execute<{ version: string | null }>(sql`select sportmap.public_cover_key(${id}) as version`);
  return cover?.version ?? null;
});

export function publicCoverPath(id: string, version: string) {
  return `/api/games/${encodeURIComponent(id)}/public-cover/${encodeURIComponent(version)}`;
}
