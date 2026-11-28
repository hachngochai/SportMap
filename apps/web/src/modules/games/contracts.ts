import type { SessionLocationKind } from "./session-location";
import type { SkillLevel } from "./skill-levels";
import type { PositionCapacity } from "./positions";
import type { Point } from "@/modules/map/search";

export type Sport = {
  soloRecruitment?: boolean;
  skillLevels?: string[];
  profileField?: GameField | null;
  id: string;
  name: { vi: string; en: string };
  icon: string;
  color: "green" | "orange" | "blue";
};

export type Venue = {
  id: string;
  kind?: SessionLocationKind;
  name: string;
  area: string;
  city?: string;
  point: Point;
  photoUrl?: string;
  googleMapsCid?: string;
};

type LocalizedLabel = { vi: string; en: string };
export type GameField = { id: string; label: LocalizedLabel; section?: "session" | "advanced"; options: { id: string; label: LocalizedLabel }[] };
export type GameChoice = { id: string; label: LocalizedLabel; value: LocalizedLabel; section?: GameField["section"] };

export type Game = {
  rawChoices?:Record<string,string>;
  assessment?:import("./sport-domain").SportAssessment|null;
  id: string;
  sportId: string;
  title: { vi: string; en: string };
  venue: Venue;
  startsAt: string;
  openSlots: number;
  positions?: PositionCapacity | null;
  level: SkillLevel | "all";
  choices?: GameChoice[];
  brief?: import("./session-brief").SessionBrief;
  timeZone?: string;
  acceptsRequests?: boolean;
};

export type GameResult = { game: Game; distanceKm?: number; pilotReceipt?: string;skillMatch?:import("./search-criteria").SearchMatch;
  recommendationReasons?: import("../recommendations/contract").RecommendationReason[];
  liveState?: "open" | "full" | "closed" | "started" | "cancelled" };
