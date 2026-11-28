import { z } from "zod";
import { duprRating, pickleballRatingTypes } from "./pickleball/plan.ts";
import { courtModes } from "./court-plan.ts";
import { outdoorText } from "./outdoor-route.ts";

export const seatKey = z.string().regex(/^[a-f0-9]{64}$/);
export const presence = z.enum(["absent", "ready", "rest"]);
const placement = z.object({ court: z.number().int().min(1).max(16), side: z.enum(["a", "b"]) });
const groupId = z.uuidv4().regex(/^[a-f0-9-]+$/);
export const courtPicks = z.record(seatKey, placement);
export type CourtPicks = z.infer<typeof courtPicks>;
export const courtGrouping = z.strictObject({
  groups: z.record(groupId, outdoorText(32, 2)),
  courts: z.record(z.string().regex(/^(?:[1-9]|1[0-6])$/), groupId),
  seats: z.record(seatKey, groupId),
}).refine(({ groups, courts, seats }) => {
  const labels = Object.values(groups).map(label => label.toLowerCase());
  const onCourt = new Set(Object.values(courts));
  return labels.length <= 16 && new Set(labels).size === labels.length
    && Object.keys(groups).every(id => onCourt.has(id))
    && [...onCourt, ...Object.values(seats)].every(id => Object.hasOwn(groups, id));
});
export type CourtGrouping = z.infer<typeof courtGrouping>;
export const courtRotation = z.object({
  title: z.string(), revision: z.number().int().nonnegative(), version: z.number().int().nonnegative(),
  canEdit: z.boolean(), canRun: z.boolean(), running: z.boolean(), mode: z.enum(courtModes),
  resource: z.enum(["court", "table"]).optional(),
  playersPerSide: z.union([z.literal(1),z.literal(2),z.literal(3),z.literal(5)]).optional(),
  winnerStays: z.boolean().optional(),
  liveCourts: z.array(placement.shape.court).optional(),
  retained: courtPicks.optional(),
  grouping: courtGrouping.nullish(),
  courts: z.array(z.string()).min(1).max(16), simultaneous: z.number().int().positive(), rounds: z.number().int().nonnegative(),
  people: z.array(z.object({
    key: seatKey, label: z.string(), status: presence, pick: placement.nullable(),
    played: z.number().int().nonnegative(), pairedWith: seatKey.nullable(),
    pickleballRating: z.object({
      type: z.enum(pickleballRatingTypes), declared: z.boolean(), value: duprRating.nullable(),
    }).nullish(),
  })),
});
export type CourtRotation = z.infer<typeof courtRotation>;
type CourtPerson = CourtRotation["people"][number];

function formTeams(ready: CourtPerson[], available: Set<string>, perSide: number) {
  const teams: string[][] = [];
  let singles: string[] = [];
  for (const player of ready) {
    if (!available.delete(player.key)) continue;
    if (perSide === 2 && player.pairedWith && available.delete(player.pairedWith)) {
      teams.push([player.key, player.pairedWith]);
    } else {
      singles.push(player.key);
      if (singles.length === perSide) {
        teams.push(singles);
        singles = [];
      }
    }
  }
  return teams;
}

function suggestGroupedRound(board: CourtRotation, grouping: CourtGrouping, ready: CourtPerson[], perSide: number, maxCourts: number) {
  const rounds: { court: number; a: string[]; b: string[]; previousTurns: number }[] = [];
  const gamesPlayed = new Map(ready.map(person => [person.key, person.played]));
  for (const group of ["", ...Object.keys(grouping.groups)]) {
    const players = ready.filter(person => (grouping.seats[person.key] ?? "") === group);
    const teams = formTeams(players, new Set(players.map(person => person.key)), perSide);
    const courts = board.courts.map((_, index) => index + 1).filter(court => (grouping.courts[court] ?? "") === group);
    for (const [index, court] of courts.entries()) {
      const a = teams[index * 2], b = teams[index * 2 + 1];
      if (!a || !b) break;
      const previousTurns = Math.max(...[...a, ...b].map(key => gamesPlayed.get(key) ?? 0));
      rounds.push({ court, a, b, previousTurns });
    }
  }
  const picks: CourtPicks = {};
  // Pick the least-served full groups first when there are more courts than
  // the simultaneous limit allows. The organizer can still adjust the picks.
  for (const { court, a, b } of rounds.sort((left, right) => left.previousTurns - right.previousTurns || left.court - right.court).slice(0, maxCourts)) {
    for (const key of a) picks[key] = { court, side: "a" };
    for (const key of b) picks[key] = { court, side: "b" };
  }
  return picks;
}

export function suggestRound(board: CourtRotation): CourtPicks {
  const ready = board.people.filter(person => person.status === "ready").sort((a,b) => a.played-b.played);
  const perSide = board.playersPerSide ?? (board.mode === "singles" ? 1 : 2);
  const maxCourts = Math.min(board.courts.length, Math.floor(board.simultaneous / (2 * perSide)), Math.floor(ready.length / (2 * perSide)));
  if (board.grouping && Object.keys(board.grouping.groups).length > 0) return suggestGroupedRound(board, board.grouping, ready, perSide, maxCourts);
  const people = new Set(ready.map(person => person.key));
  const retainedByCourt = new Map<number, { keys: string[]; side: "a" | "b"; conflicting: boolean }>();
  for (const [key, pick] of Object.entries(board.winnerStays ? board.retained ?? {} : {})) {
    if (!people.has(key)) continue;
    const existing = retainedByCourt.get(pick.court);
    if (existing) {
      if (existing.side !== pick.side) existing.conflicting = true;
      else existing.keys.push(key);
    } else {
      retainedByCourt.set(pick.court, { keys: [key], side: pick.side, conflicting: false });
    }
  }
  const retained = [...retainedByCourt.entries()].sort(([a], [b]) => a - b)
    .filter(([court, team]) => !team.conflicting && court <= board.courts.length && team.keys.length === perSide).slice(0, maxCourts);
  for (const [,team] of retained) for (const key of team.keys) people.delete(key);
  const teams = formTeams(ready, people, perSide);
  const picks: CourtPicks = {};
  const used = new Set<number>();
  const add = (court: number, side: "a"|"b", team: string[]) => {
    for (const key of team) picks[key]={court,side};
  };
  for (const [court,prior] of retained) {
    const opponent = teams.shift();
    if (!opponent) break;
    add(court,prior.side,prior.keys);
    add(court,prior.side==="a"?"b":"a",opponent);
    used.add(court);
  }
  for (let court=1; court<=board.courts.length && used.size<maxCourts && teams.length>=2; court++) {
    if (used.has(court)) continue;
    const [home,away] = teams.splice(0,2);
    add(court,"a",home);
    add(court,"b",away);
    used.add(court);
  }
  return picks;
}
