import type { MessagePage } from "@/modules/chat/contracts";

export const times = ["flexible", "weekday-evening", "weekend"] as const;
export const styles = ["social", "practice", "beginner-friendly"] as const;
export const discoveryModes = ["hidden", "area", "profile"] as const;
export type DiscoveryMode = (typeof discoveryModes)[number];
export type PlayTime = (typeof times)[number];
export type PlayStyle = (typeof styles)[number];

export type Profile = { play_cell?: string | null; city_id: string; visible: boolean; play_time: PlayTime; play_style: PlayStyle; sports: string[]; private_area_note: string };
export type ProfileDetails = { display_name: string; bio: string; has_avatar?: boolean; levels: Record<string, string>; preferences?: Record<string, string>;assessments?:Record<string,import("../games/sport-domain").SportAssessment[]> };
export type PlayerCard = { id: string; anonymous: true } | { anonymous?: false;publicProfile?:boolean;availability?:import("../games/time-domain").WeeklyAvailability|null;scheduleMatch?:"overlap"|"none"|"unknown";assessments?:import("../games/sport-domain").SportAssessment[]; trust?: { score: number | null; attended: number; absent: number }; bio?: string; preference?: string; level?: string | null; id: string; alias: string; city: string; time: PlayTime; style: PlayStyle; demo: boolean; has_avatar?: boolean; avatar_tag?: string | null };
export type Invite = { id: string; alias: string; sport: string; incoming: boolean; has_chat?: boolean; state: "pending" | "accepted" | "declined" | "expired" | "withdrawn" | "blocked" };
export type Thread = { alias: string; state: "pending" | "accepted"; incoming: boolean; can_send: boolean; can_open: boolean;
  game_id: string | null; page: MessagePage<{ id: string; mine: boolean; text: string }> };
