import { z } from "zod";

export const meetingGroupSport = z.enum(["running", "cycling"]);
export type MeetingGroupSport = z.infer<typeof meetingGroupSport>;
export const meetingGroupQuery = z.strictObject({ sport: meetingGroupSport.optional(), from_intent: z.uuid().optional() });

export function meetingGroupPath(query: z.infer<typeof meetingGroupQuery> = {}) {
  const params = new URLSearchParams();
  if (query.sport) params.set("sport", query.sport);
  if (query.from_intent) params.set("from_intent", query.from_intent);
  return "/groups/new-meeting" + (params.size ? "?" + params : "");
}
