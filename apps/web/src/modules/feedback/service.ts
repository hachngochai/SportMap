import "server-only";
import {cache} from "react";
import {z} from "zod";
import {v6Capabilities} from "@/config/v6";
import {createAuthClient} from "@/modules/auth/server";
import {operatorTicketSchema, ticketSchema} from "./contract";
import type {FeedbackCursor} from "./pagination";

export function feedbackAppVersion() {
  const supplied = process.env.SPORTMAP_V6_APP_VERSION ?? "";
  return /^[a-zA-Z0-9._-]{1,64}$/.test(supplied) ? supplied : "sportmap-v6";
}

export function feedbackSecret() {
  const secret = process.env.SPORTMAP_V6_FEEDBACK_SECRET ?? "";
  return /^[A-Za-z0-9_-]{32,128}$/.test(secret) ? secret : null;
}

const cursors = {
  next: z.uuid().nullable(),
  nextSubmittedAt: z.iso.datetime({offset:true}).nullish(),
  cursorExpired: z.boolean().optional(),
};
const list = z.object({rows:z.array(ticketSchema).max(25), ...cursors});
const operatorList = z.object({rows:z.array(operatorTicketSchema).max(25), ...cursors,
  assignees:z.array(z.object({id:z.uuid(),label:z.string()}))});

async function readFeedback(operator: boolean, before: FeedbackCursor, focus: string | null) {
  const client = await createAuthClient();
  if (!client) return null;
  const params = {operator_view:operator,before_id:before.before ?? null,focus_id:focus};
  const result = await client.rpc("sportmap_v6_feedback_list_v2",{...params,before_submitted_at:before.before_at ?? null});
  // Keep the web rollout compatible with the previous database schema.
  if (result.error?.code === "PGRST202") return (await client.rpc("sportmap_v6_feedback_list",params)).data;
  return result.data;
}

export const loadFeedback = cache(async (before: FeedbackCursor, focus: string|null) => {
  const parsed = list.safeParse(await readFeedback(false,before,focus));
  return parsed.success ? parsed.data : null;
});

export async function loadOperatorFeedback(before: FeedbackCursor) {
  if (!(await v6Capabilities()).feedback) return null;
  const parsed = operatorList.safeParse(await readFeedback(true,before,null));
  return parsed.success ? parsed.data : null;
}
