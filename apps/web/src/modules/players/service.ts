import "server-only";
import {cache} from "react";
import { sql } from "drizzle-orm";
import { notFound, redirect } from "next/navigation";
import { getDatabase } from "@/db/client";
import { createAuthClient, getSessionAccess } from "@/modules/auth/server";
import { readCountryConfig } from "@/config/country-flags";
import { edgePublicCache } from "@/config/edge-cache";
import { discoveryCountryCode } from "@/modules/map/country-config";
import { discoveryAnchorsQuery, discoveryCountryQuery } from "@/modules/map/discovery-query";
import type { Point, Bounds } from "@/modules/map/search";
import type { Sport } from "@/modules/games/contracts";
import type { SportAssessment } from "@/modules/games/sport-domain";
import type { WeeklyAvailability } from "@/modules/games/time-domain";
import type { DiscoveryMode, Invite, Profile } from "./types";
import type { RadarSnapshot } from "./radar-types";

export async function requirePlayers(path: string) {
  const client = await createAuthClient();
  if (!client) notFound();
  const access = await getSessionAccess();
  if (access.status === "restricted") redirect("/account/restricted");
  if (access.status === "guest") redirect("/login?next=" + encodeURIComponent(path));
  if (!(await playerDiscoveryEnabled())) notFound();
  return client;
}

// Public country flags, cached for this request only via readCountryConfig.
export const playerPageFeatures=cache(async()=>{
  const flags = await readCountryConfig();
  return { enabled: flags.playerDiscoveryEnabled, canReport: flags.safetyReportsEnabled, hasIntents: flags.coreFeaturesEnabled };
});
export async function playerDiscoveryEnabled() {
  return (await playerPageFeatures()).enabled===true;
}

export async function playerCatalog() {
  const code = discoveryCountryCode();
  // Public sports/cities catalog: cached briefly in the Worker isolate (no-op elsewhere).
  const [catalog] = await edgePublicCache("player-catalog:" + code, () => getDatabase().execute<{
    sports: Sport[]; cities: {id:string; label:string; point:Point}[]; bounds:Bounds;
  }>(sql`
    select c.country->'bounds' as bounds,
      (select coalesce(jsonb_agg(a), '[]'::jsonb) from (${discoveryAnchorsQuery(code)}) a) as cities,
      (select coalesce(jsonb_agg(s), '[]'::jsonb) from (
        select s.id, jsonb_build_object('vi',s.name_vi,'en',s.name_en) as name, s.icon, s.color,
          s.skill_levels as "skillLevels",
          (select f from jsonb_array_elements(s.game_fields) f where f->>'id'=s.profile_field limit 1) as "profileField"
        from sportmap.sports s order by s.sort_order,s.id
      ) s) as sports
    from (${discoveryCountryQuery(code)}) c
  `));
  return catalog;
}

type PlayerPageSnapshot = {
  profile: Omit<Profile,"private_area_note"> | null;
  invites: Invite[];
  area: string | null;
  radar: RadarSnapshot | null;
  mode: DiscoveryMode | null;
  assessments: Record<string,SportAssessment[]> | null;
  availability: WeeklyAvailability | null;
  warning?: boolean;
};

export async function loadPlayerPage(client: Awaited<ReturnType<typeof requirePlayers>>, aa: boolean): Promise<PlayerPageSnapshot> {
  const country = discoveryCountryCode();
  const snapshot = await client.rpc("sportmap_my_player_page",{country,include_aa:aa});
  if (snapshot.data) return snapshot.data as PlayerPageSnapshot;
  if (snapshot.error?.code !== "PGRST202") throw new Error("Unable to load player discovery.");

  // A worker can still serve an older schema while its migration is in flight.
  const [profile,invites,area,radar,mode,assessments,availability] = await Promise.all([
    client.rpc("sportmap_my_player_profile"),client.rpc("sportmap_my_player_invites_v2"),
    client.rpc("sportmap_my_play_area"),client.rpc("sportmap_my_ready_radar",{country}),
    client.rpc("sportmap_my_discovery_mode"),aa?client.rpc("sportmap_my_sport_domains"):null,
    aa?client.rpc("sportmap_my_availability"):null,
  ]);
  if (area.error || assessments?.error || availability?.error) throw new Error("Unable to load player discovery.");
  return {profile:profile.data?.[0]??null,invites:invites.data??[],area:area.data,radar:radar.data,
    mode:mode.data,assessments:assessments?.data??null,availability:availability?.data??null,
    warning:!!(profile.error || invites.error || mode.error)};
}
