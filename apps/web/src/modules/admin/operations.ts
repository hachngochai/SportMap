import { z } from "zod";

const count = z.number().int().nonnegative();
const date = z.iso.datetime({ offset: true }).nullable();
export const operationsState = z.object({
  canModerate: z.boolean(),
  venues: z.object({ pending: count, aged: count, oldest: date, unassigned: count }),
  reports: count, attendanceCases: count, groupCalendarDue: count,
  lastDueRun: z.object({ at: date.unwrap(), ms: count }).nullable(),
  email: z.object({ enabled: z.boolean(), due: count, retrying: count, sending: count, failed: count, oldestPending: date }),
});
export type OperationsState = z.infer<typeof operationsState>;
