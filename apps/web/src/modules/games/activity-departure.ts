import { z } from "zod";

const dateTime = z.iso.datetime({ offset: true });
export const activityDeparture = z.object({
  revision: z.number().int().nonnegative(),
  canReport: z.boolean(),
  reported: dateTime.nullable(),
  timeZone: z.string(),
  reports: z.array(z.object({ reportedAt: dateTime, name: z.string() })),
});
export type ActivityDeparture = z.infer<typeof activityDeparture>;
