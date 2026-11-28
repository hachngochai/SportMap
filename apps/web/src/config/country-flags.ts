import "server-only";
import { cache } from "react";
import { getDatabase } from "@/db/client";
import { discoveryCountryCode } from "@/modules/map/country-config";
import { countryConfigQuery, type CountryConfig } from "./country-flags-query";
import { edgePublicCache } from "./edge-cache";

export type { CountryConfig };

const emptyConfig: CountryConfig = {
  gameCreationEnabled: false,
  playerDiscoveryEnabled: false,
  gameInboxEnabled: false,
  gameChatEnabled: false,
  safetyReportsEnabled: false,
  coreFeaturesEnabled: false,
  waitlistEnabled: false,
  sportGroupsEnabled: false,
  groupPhotosEnabled: false,
  sessionEmailEnabled: false,
  sessionLocationVersion: null,
  aaCapability: null,
  searchCapability: null,
};

// Public country flags and read-only capability snapshots share one SQL read
// per server request so routes avoid queueing multiple queries on a single socket.
export const readCountryConfig = cache(async (): Promise<CountryConfig> => {
  const code = discoveryCountryCode();
  const databaseSource = process.env.DISCOVERY_SOURCE === "database";
  const wantGroups = process.env.SPORTMAP_GROUPS_ENABLED === "true" && databaseSource;
  const wantGroupPhotos = wantGroups && process.env.SPORTMAP_GROUP_PHOTOS_ENABLED === "true";
  const wantSessionEmail = process.env.SPORTMAP_SESSION_EMAIL_ENABLED === "true" && databaseSource;
  const wantSessionLocations = process.env.SPORTMAP_SESSION_LOCATIONS_ENABLED === "true" && databaseSource;
  const wantAa = process.env.SPORTMAP_AA_ENABLED === "true" && databaseSource;
  const wantSearchV2 = process.env.SPORTMAP_DISCOVERY_V2_ENABLED === "true" && databaseSource;

  const options = { wantGroups, wantGroupPhotos, wantSessionEmail, wantSessionLocations, wantAa, wantSearchV2 };
  // Public country flags only; the isolate cache is a no-op outside Cloudflare.
  const [row] = await edgePublicCache("country-flags:" + code + ":" + JSON.stringify(options),
    () => getDatabase().execute<CountryConfig>(countryConfigQuery(code, options)));
  return row ?? emptyConfig;
});
