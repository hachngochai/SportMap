import { z } from "zod";

const count = z.number().int().nonnegative();
const counts = { venues: count, sourced: count, sessions: count };
export const coverageSchema = z.object({
  administrative: z.object({ provinces: count, communes: count, familiar: count, versions: z.array(z.string()) }),
  unassignedVenues: count, unassignedSessions: count,
  sports: z.array(z.object({ id: z.string(), label: z.string() })),
  provinces: z.array(z.object({
    id: z.string(), label: z.string(), cityId: z.string().nullable(), ...counts, sports: z.array(z.object({ id: z.string(), ...counts })),
  })),
});
export type Coverage = z.infer<typeof coverageSchema>;
