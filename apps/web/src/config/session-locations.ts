import "server-only";
import { cache } from "react";
import { readCountryConfig } from "./country-flags";

export function sessionLocationSchemaConfigured() {
  return process.env.SPORTMAP_SESSION_LOCATIONS_ENABLED === "true" && process.env.DISCOVERY_SOURCE === "database";
}

export const sessionLocationsEnabled = cache(async () => {
  if (!sessionLocationSchemaConfigured()) return false;
  return (await readCountryConfig()).sessionLocationVersion === 1;
});
