import {z} from "zod";
import {palettes} from "../preferences/appearance.ts";

export const feedbackKinds = ["idea","bug"] as const;
export const feedbackStates = ["new","triaged","in_progress","resolved","declined"] as const;
export const imageByteLimit = 512 * 1024;
export const imageBase64Limit = Math.ceil(imageByteLimit / 3) * 4;
export const feedbackContextSchema = z.strictObject({
  route:z.string().max(100),
  version:z.string().regex(/^[a-zA-Z0-9._-]{1,64}$/),
  palette:z.enum(palettes),
  device:z.enum(["mobile","desktop"]),
});
export type FeedbackContext = z.infer<typeof feedbackContextSchema>;

export const feedbackInput = z.strictObject({
  id:z.uuid(),
  boundary:z.uuid().nullable(),
  message:z.string().trim().min(3).max(1500).refine(value => !value.includes("\0")),
  kind:z.enum(feedbackKinds).nullable(),
  contact:z.boolean(),
  email:z.email().max(254).nullable(),
  context:feedbackContextSchema,
  image:z.string().max(imageBase64Limit).regex(/^[A-Za-z0-9+/]+={0,2}$/).nullable(),
});
export type FeedbackInput = z.infer<typeof feedbackInput>;

const auditSchema = z.object({createdAt:z.string(), change:z.object({from:z.enum(feedbackStates),to:z.enum(feedbackStates),
  replyChanged:z.boolean()}),note:z.string().nullable(),actor:z.string().nullable()});
export const ticketSchema = z.object({
  id:z.uuid(), message:z.string(), kind:z.enum(feedbackKinds).nullable(), status:z.enum(feedbackStates), reply:z.string().nullable(),
  submittedAt:z.string(), hasImage:z.boolean(), context:feedbackContextSchema,
});
export const operatorTicketSchema = ticketSchema.extend({
  revision:z.number().int(), assignedTo:z.uuid().nullable(), tags:z.array(z.string()), mergedInto:z.uuid().nullable(),
  guest:z.boolean(), contact:z.string().nullable(), audit:z.array(auditSchema),
});
export type FeedbackTicket = z.infer<typeof ticketSchema>;
export type OperatorTicket = z.infer<typeof operatorTicketSchema>;
export type Assignee = {id:string;label:string};

const publicRoutes = new Set(["/","/games/new","/players","/my-games","/groups","/intents","/notifications",
  "/account","/settings","/onboarding","/feedback"]);
const gameRoutes = new Set(["detail","chat","join"]);

export function feedbackRoute(raw: string) {
  const path = raw.split(/[?#]/,1)[0];
  if (publicRoutes.has(path)) return path;
  const [,root,id,action] = path.split("/");
  if (root === "games" && id) {
    if (gameRoutes.has(id)) return "/games/" + id;
    return "/games/" + (action === "chat" || action === "join" ? action : "detail");
  }
  if (root === "players" && id) return id === "chat" ? "/players/chat" : "/players/profile";
  if (root === "account") return "/account";
  if (root === "groups") return "/groups";
  return "/other";
}
