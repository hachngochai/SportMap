import { sql } from "drizzle-orm";

export type CountryConfig = {
  gameCreationEnabled: boolean;
  playerDiscoveryEnabled: boolean;
  gameInboxEnabled: boolean;
  gameChatEnabled: boolean;
  safetyReportsEnabled: boolean;
  coreFeaturesEnabled: boolean;
  waitlistEnabled: boolean;
  sportGroupsEnabled: boolean;
  groupPhotosEnabled: boolean;
  sessionEmailEnabled: boolean;
  sessionLocationVersion: number | null;
  aaCapability: { version?: unknown; ready?: unknown; domainVersion?: unknown; timeVersion?: unknown } | null;
  searchCapability: { version?: unknown; ready?: unknown } | null;
};

export type CountryConfigOptions = {
  wantGroups: boolean;
  wantGroupPhotos: boolean;
  wantSessionEmail: boolean;
  wantSessionLocations: boolean;
  wantAa: boolean;
  wantSearchV2: boolean;
};

export function countryConfigQuery(code: string, options: CountryConfigOptions) {
  return sql`
    select
      game_creation_enabled as "gameCreationEnabled",
      player_discovery_enabled as "playerDiscoveryEnabled",
      game_inbox_enabled as "gameInboxEnabled",
      game_chat_enabled as "gameChatEnabled",
      safety_reports_enabled as "safetyReportsEnabled",
      core_features_enabled as "coreFeaturesEnabled",
      waitlist_enabled as "waitlistEnabled",
      ${options.wantGroups ? sql`core_features_enabled and sport_groups_enabled` : sql`false`} as "sportGroupsEnabled",
      ${options.wantGroupPhotos ? sql`core_features_enabled and sport_groups_enabled and group_photos_enabled` : sql`false`} as "groupPhotosEnabled",
      ${options.wantSessionEmail ? sql`session_email_enabled` : sql`false`} as "sessionEmailEnabled",
      ${options.wantSessionLocations ? sql`sportmap.session_location_capability(${code})` : sql`null::integer`} as "sessionLocationVersion",
      ${options.wantAa ? sql`public.sportmap_aa_capability()` : sql`null::jsonb`} as "aaCapability",
      ${options.wantSearchV2 ? sql`public.sportmap_search_capability()` : sql`null::jsonb`} as "searchCapability"
    from sportmap.countries
    where code = ${code}
  `;
}
