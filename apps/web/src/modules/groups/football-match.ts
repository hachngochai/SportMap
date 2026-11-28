import { z } from "zod";
import { sportDomain } from "../games/sport-domain.ts";
import { sessionFee } from "../games/session-terms.ts";

export const footballMatchFormats = sportDomain("football")?.disciplines.flatMap(discipline => discipline.formats) ?? [];
export const footballMatchIntensity = z.enum(["friendly", "moderate", "competitive"]);
export const footballMatchFormat = z.string().refine(id => footballMatchFormats.some(format => format.id === id));
export const footballMatchStatus = z.enum(["pending", "accepted", "declined", "withdrawn", "cancelled"]);
export const matchTerms = z.strictObject({
  venueId: z.string().regex(/^[a-zA-Z0-9-]{1,160}$/).nullable(),
  formatId: footballMatchFormat,
  intensity: footballMatchIntensity,
  duration: z.number().int().min(15).max(720),
  fee: sessionFee,
});
export type MatchTerms = z.infer<typeof matchTerms>;
export const footballMatch = z.object({
  ownTeam: z.string(), opponent: z.string(), startsAt: z.iso.datetime({ offset: true }), localStart: z.string(),
  zone: z.string(), status: footballMatchStatus, revision: z.number().int().nonnegative(), proposerIsViewer: z.boolean(),
  venueName: z.string().nullable(), venueAddress: z.string().nullable(), venueCity: z.string().nullable(), activeVenue: z.boolean(),
  canAccept: z.boolean(), formsOpen: z.boolean(), terms: matchTerms,
});
export const footballMatchTeam = z.object({ name: z.string(), zone: z.string() });
