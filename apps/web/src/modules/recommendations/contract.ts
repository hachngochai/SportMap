import type {DiscoveryInput} from "../map/discovery-input";
import type {Bounds} from "../map/search";

export const recommendationReasons = ["sport","area","schedule","level","format","pace","goal"] as const;
export type RecommendationReason = typeof recommendationReasons[number];
export type RecommendationContext = {
  revision: string;
  city: string;
  sportIds: string[];
  eligible: boolean;
  personalize: boolean;
};
export type PlayerSuggestion = {
  id: string;
  name: string;
  sportId: string;
  reason: "sport" | "level";
  hasAvatar?: boolean;
  avatarTag?: string | null;
};

export function hasManualSearch(query: DiscoveryInput, country: Bounds) {
  if (query.area.mode !== "bounds") return true;
  const {bounds} = query.area;
  return Object.entries(country).some(([key, value]) => bounds[key as keyof Bounds] !== value)
    || Boolean(query.query || query.sportId || query.venueId || query.time || query.hours || query.tonight ||
      query.criteria || query.level || query.domain || query.endurance || query.soloOnly || query.waitlistOnly);
}
