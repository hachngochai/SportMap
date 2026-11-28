import { z } from "zod";
import { basketballFormats, basketballMatchRules } from "../games/basketball/plan.ts";
import { sportDomain } from "../games/sport-domain.ts";
import { footballMatch, footballMatchIntensity, footballMatchTeam, matchTerms } from "./football-match.ts";

export const teamMatchSport = z.enum(["football", "basketball"]);
export type TeamMatchSport = z.infer<typeof teamMatchSport>;
export const basketballMatchTerms = matchTerms.extend({
  formatId: z.enum(basketballFormats),
  basketball: basketballMatchRules,
}).refine(terms => terms.formatId !== "5v5" || terms.basketball.court === "full");
export type TeamMatchTerms = z.infer<typeof basketballMatchTerms> | z.infer<typeof matchTerms>;

export const teamMatch = z.discriminatedUnion("sport", [
  footballMatch.extend({ sport: z.literal("football") }),
  footballMatch.extend({ sport: z.literal("basketball"), terms: basketballMatchTerms }),
]);
export const teamMatchTeam = footballMatchTeam.extend({ sport: teamMatchSport });
export const opponentTeams = z.array(z.object({ id: z.uuid(), name: z.string(), sport: teamMatchSport }));
export type OpponentTeam = z.infer<typeof opponentTeams>[number];
export const opponentTarget = z.object({ name: z.string(), sport: teamMatchSport, formatId: z.string(), intensity: footballMatchIntensity });
export type OpponentTarget = z.infer<typeof opponentTarget> & { id: string };

export function teamMatchFormats(sport: TeamMatchSport) {
  return sportDomain(sport)?.disciplines.flatMap(discipline => discipline.formats) ?? [];
}
