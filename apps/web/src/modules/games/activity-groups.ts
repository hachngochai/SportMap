import { z } from "zod";
import { formatPace } from "./sport-domain.ts";
import { rideRangeText } from "./cycling/summary.ts";
import { swimPaceText } from "./swimming/summary.ts";
import type { SessionBrief } from "./session-brief.ts";
import type { RunPaceGroup } from "./running/plan.ts";

export const activityGroupStatus = z.object({
  status: z.string().nullable(), selected: z.uuid().nullable(),
  groups: z.array(z.object({ id: z.uuid(), available: z.boolean() })),
});
export const myActivityGroups = z.array(z.object({
  gameId: z.string(), current: z.boolean(), grouped: z.boolean(), groupAvailable: z.boolean(),
}));
export const hostActivityGroups = z.array(z.object({ gameId: z.string(), playerId: z.uuid(), label: z.string() }));

export type ActivityGroupChoice = { id: string; label: string; available: boolean };
const runningLabel = (item: RunPaceGroup) => item.label + " · " + formatPace(item.pace.fast) + "–" + formatPace(item.pace.slow) + "/km";

export function activityGroupOptions(brief: SessionBrief, availability?: z.infer<typeof activityGroupStatus>["groups"]): ActivityGroupChoice[] | null {
  const run = brief.running?.goal;
  const ride = brief.cycling?.speed;
  const swim = brief.swimming?.groups;
  const groups = run?.kind === "groups" ? run.groups.map(item => ({ id: item.id, label: runningLabel(item) }))
    : ride?.kind === "groups" ? ride.groups.map(item => ({ id: item.id, label: item.label + " · " + rideRangeText(item.range) }))
    : swim?.length ? swim.map(item => ({ id: item.id, label: item.label + (item.pace ? " · " + swimPaceText(item.pace) : "") })) : null;
  if (!groups) return null;
  const byId = new Map(availability?.map(item => [item.id, item.available]));
  return groups.map(item => ({ ...item, available: byId.get(item.id) === true }));
}
