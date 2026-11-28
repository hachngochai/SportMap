import type { Game, GameResult, Sport, Venue } from "@/modules/games/contracts";
import type { SearchPlace } from "./places";
import type { Country } from "./country";

export type DiscoveryResponse = {
  results: GameResult[];
  hasMore: boolean;
  nextCursor?: string;
  catalogRevision?: string;
};

export type CatalogVenue = Venue & { sportIds: string[];cityId?:string;timeZone?:string };
export type VenueDiscoveryResponse = {
  results: { venue: CatalogVenue; distanceKm?: number }[];
  hasMore: boolean;
  nextCursor?: string;
};

export type DiscoveryPageData = {
  v6?: {
    view: "all" | "personalized";
    recommendations: import("../recommendations/contract").RecommendationContext | null;
    initial: DiscoveryResponse | null;
    resumeProfile: boolean;
    boundary: string | null;
    activity?: import("../recommendations/discovery-tools").DiscoveryActivity;
    players?: import("../recommendations/contract").PlayerSuggestion[];
  };
  initialError?: "time" | "region" | "unavailable";
  initialVenues?: VenueDiscoveryResponse;
  initialFilters?:import("./discovery-filters").DiscoveryFilters;
  initialCollection?:"games"|"venues";
  aa?:boolean;
  v2?:boolean;
  sessionPlans?:boolean;
  country: Country;
  sports: Sport[];
  now: string;
  canUseCore?: boolean;
  canSignIn: boolean;
  canCreateGame: boolean;
  canFindPlayers: boolean;
  canFindWaitlist?: boolean;
} & (
  | { source: "sample"; games: Game[]; places: SearchPlace[] }
  | { source: "database"; initial: DiscoveryResponse; canGeocode: boolean }
);
