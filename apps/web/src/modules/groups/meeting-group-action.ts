"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { sessionLocationsEnabled } from "@/config/session-locations";
import { mutationClient } from "@/modules/auth/guard";
import { parseSessionLocationForm } from "@/modules/games/session-location";
import { discoveryCountryCode } from "@/modules/map/country-config";
import { meetingGroupSport } from "./meeting-group";
import { sportGroupsEnabled } from "./service";

const details = z.object({
  request: z.uuid(), name: z.string().trim().min(2).max(48), sport: meetingGroupSport,
  day: z.coerce.number().int().min(1).max(7), time: z.string().regex(/^(?:[01]\d|2[0-3]):[0-5]\d$/),
  seats: z.coerce.number().int().min(2).max(50), source: z.union([z.uuid(), z.literal("")]),
});
const failure = z.enum(["unavailable", "invalid", "limited"]);
export type MeetingGroupError = z.infer<typeof failure> | "invalid_place" | "error";

export async function createMeetingGroup(_previous: MeetingGroupError | null, form: FormData): Promise<MeetingGroupError> {
  const target = details.safeParse(Object.fromEntries(form));
  if (!target.success) return "invalid";
  const location = parseSessionLocationForm(form);
  if (!location.success || location.data.kind !== "meeting") return "invalid_place";
  const client = await mutationClient();
  if (!client || !await sessionLocationsEnabled() || !await sportGroupsEnabled()) return "unavailable";
  const { request, name, day, sport, seats, time, source } = target.data;
  const { data, error } = await client.rpc("sportmap_create_meeting_group", {
    country: discoveryCountryCode(), request_id: request, group_name: name, location: location.data,
    sport, day_of_week: day, start_time: time, seats, from_intent: source || null,
  });
  if (error) return "error";
  if (data === "saved") redirect(`/groups/${request}#calendar`);
  const parsed = failure.safeParse(data);
  return parsed.success ? parsed.data : "error";
}
