import {z} from "zod";

const gameId = z.string().regex(/^[a-zA-Z0-9-]{1,80}$/);
const scope = z.enum(["inbox","activity","home","game","game-chat","direct-chat","feedback","session"]);
export const liveScopeSchema = z.strictObject({
  scope, target:z.string().max(80).nullable(),
  cards:z.array(gameId).max(24),
}).superRefine((value, ctx) => {
  const {scope, target, cards} = value;
  const targetValid = scope === "game" || scope === "game-chat" ? gameId.safeParse(target).success
    : scope === "direct-chat" ? z.uuid().safeParse(target).success : target === null;
  if (!targetValid || (scope !== "home" && cards.length) || new Set(cards).size !== cards.length) {
    ctx.addIssue({code:"custom",message:"invalid scope"});
  }
});
export type LiveScope = z.infer<typeof liveScopeSchema>;

const nullableRevision = z.string().max(64).nullable();
export const liveSnapshotSchema = z.discriminatedUnion("status", [
  z.object({status:z.literal("ok"), observedAt:z.number().int(), unread:z.number().int().min(0).max(100),
    access:z.boolean(), revision:nullableRevision, rights:nullableRevision, latest:nullableRevision, inbox:nullableRevision,
    catalog:nullableRevision, slots:z.record(gameId,z.object({
      openSlots:z.number().int().nonnegative(), acceptsRequests:z.boolean(),
      state:z.enum(["open","full","closed","started","cancelled"]),
    }).nullable()).nullable(),
  }),
  z.object({status:z.literal("session")}),
  z.object({status:z.literal("disabled")}),
  z.object({status:z.literal("invalid")}),
]);
export type LiveSnapshot = z.infer<typeof liveSnapshotSchema>;
export type LiveData = Extract<LiveSnapshot,{status:"ok"}>;

export const livePacketSchema = z.object({id:z.uuid(), seq:z.number().int().positive(), value:liveSnapshotSchema});
export type LivePacket = z.infer<typeof livePacketSchema>;

export function latestLivePacket(previous: LivePacket | null, next: LivePacket): boolean {
  if (!previous) return true;
  if (previous.id === next.id) return next.seq > previous.seq;
  if (previous.value.status !== "ok") return next.value.status === "ok" || next.value.status === "session" || next.value.status === "disabled";
  if (next.value.status !== "ok") return true;
  return next.value.observedAt >= previous.value.observedAt;
}

export function liveScopeForPath(path: string, cards: string[]): LiveScope {
  if (path === "/") return {scope:"home",target:null,cards};
  if (path === "/notifications") return {scope:"inbox",target:null,cards:[]};
  if (path === "/my-games" || /^\/groups(?:\/[^/]+)?$/.test(path)) return {scope:"activity",target:null,cards:[]};
  if (path === "/feedback") return {scope:"feedback",target:null,cards:[]};
  const game = /^\/games\/([A-Za-z0-9-]{1,80})(?:\/(chat))?$/.exec(path);
  if (game && game[1] !== "new" && game[1] !== "templates") return {scope:game[2] ? "game-chat" : "game",target:game[1],cards:[]};
  const direct = /^\/players\/chat\/([a-f0-9-]{36})$/i.exec(path);
  if (direct && z.uuid().safeParse(direct[1]).success) return {scope:"direct-chat",target:direct[1],cards:[]};
  return {scope:"session",target:null,cards:[]};
}
