import "server-only";
import { cache } from "react";
import { readCountryConfig } from "@/config/country-flags";
import type { groupsVi } from "@/i18n/groups-vi";
import { sessionLocationsEnabled } from "@/config/session-locations";

export type SportGroup = {
  id: string;
  name: string;
  kind: keyof typeof groupsVi.kinds;
  mine: boolean;
  approved: boolean;
  venue: string | null;
  sport: string;
  sportId: string;
  zone: string;
  weekday: number | null;
  time: string | null;
  capacity: number | null;
  joinCode: string | null;
  teamCode: string | null;
  members: { id: string; alias: string; approved: boolean }[] | null;
  occurrences: { id: string; startsAt: string; count: number; mine: boolean; cancelled: boolean;
    capacity?: number | null; revision?: number | null; gameId?: string | null; needsReconfirmation?: boolean | null; editVersion?: number; typed?: boolean }[] | null;
  teamInvites: { id: string; startsAt: string; status: keyof typeof groupsVi.inviteStates; name: string; incoming: boolean; revision?: number | null }[] | null;
};

export const sportGroupsEnabled = cache(async () => {
  if (process.env.SPORTMAP_GROUPS_ENABLED !== "true" || process.env.DISCOVERY_SOURCE !== "database") return false;
  return (await readCountryConfig()).sportGroupsEnabled === true;
});

export const teamMatchesEnabled = cache(async () => {
  const [groups, places] = await Promise.all([sportGroupsEnabled(), sessionLocationsEnabled()]);
  return groups && places;
});

export function groupPhotosEnabled() {
  return process.env.SPORTMAP_GROUPS_ENABLED === "true" && process.env.SPORTMAP_GROUP_PHOTOS_ENABLED === "true";
}

export const groupPhotosAvailable = cache(async () => {
  if (!groupPhotosEnabled() || process.env.DISCOVERY_SOURCE !== "database") return false;
  return (await readCountryConfig()).groupPhotosEnabled === true;
});
