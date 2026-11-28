"use server";

import {z} from "zod";
import {revalidatePath} from "next/cache";
import {v6Capabilities} from "@/config/v6";
import {mutationClient} from "@/modules/auth/guard";
import {readSessionBoundary} from "@/modules/auth/server";
import {feedbackStates} from "./contract";

export type OperatorFeedbackResult = null | "saved" | "invalid" | "conflict" | "unavailable" | "session";
const fields = z.object({
  status:z.enum(feedbackStates), assignee:z.uuid().nullable(), merge:z.uuid().nullable(),
  tags:z.array(z.string().regex(/^[a-z0-9][a-z0-9-]{0,39}$/)).max(6),
  note:z.string().trim().max(1500), reply:z.string().trim().max(1500),
});

export async function updateOperatorFeedback(ticket:string, revision:number, boundary:string|null,
  _previous:OperatorFeedbackResult, form:FormData): Promise<OperatorFeedbackResult> {
  if (!z.uuid().safeParse(ticket).success || !z.number().int().nonnegative().safeParse(revision).success) return "invalid";
  if (!(await v6Capabilities()).feedback || (await readSessionBoundary()??null)!==boundary) return "session";
  const client = await mutationClient();
  if (!client) return "session";
  let result;
  if (form.get("operation")==="delete") {
    const reason = z.string().trim().min(3).max(160).safeParse(form.get("reason"));
    if (!form.has("confirmed") || !reason.success) return "invalid";
    result = await client.rpc("sportmap_v6_delete_feedback",{ticket_id:ticket,expected:revision,reason_value:reason.data});
  } else {
    const data = fields.safeParse({status:form.get("status"),assignee:form.get("assignee")||null,merge:form.get("merge")||null,
      tags:[...new Set(String(form.get("tags")??"").split(",").map(tag=>tag.trim()).filter(Boolean))],
      note:form.get("note")??"",reply:form.get("reply")??""});
    if (!data.success) return "invalid";
    const {status,assignee,merge,tags,note,reply} = data.data;
    result = await client.rpc("sportmap_v6_triage_feedback",{ticket_id:ticket,expected:revision,status_value:status,
      assignee,tags_value:tags,merge_target:merge,note_value:note,reply_value:reply});
  }
  if (result.error) return "unavailable";
  if (result.data === "saved") { revalidatePath("/admin/feedback"); return "saved"; }
  if (result.data === "invalid" || result.data === "conflict") return result.data;
  return "session";
}
