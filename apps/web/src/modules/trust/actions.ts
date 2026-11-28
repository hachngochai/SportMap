"use server";

import { z } from "zod";
import { allowsAuthMutation, createAuthClient } from "@/modules/auth/server";
import { coverReportReasons, reportKinds, reportReasons, type ReportStatus } from "./reports";

const reportInput = z.object({
  kind: z.enum(reportKinds),
  id: z.string().regex(/^(?:[a-zA-Z0-9-]{1,80})$/),
  reason: z.enum([...reportReasons, ...coverReportReasons]),
});

export async function reportContent(_previous: ReportStatus | null, form: FormData): Promise<ReportStatus> {
  if (!(await allowsAuthMutation())) return "failed";
  const input = reportInput.safeParse({ kind: form.get("kind"), id: form.get("id"), reason: form.get("reason") });
  if (!input.success) return "failed";
  const client = await createAuthClient({ writeCookies: true });
  if (!client || !(await client.auth.getUser()).data.user) return "failed";
  const { kind, id, reason } = input.data;
  const { data, error } = kind === "game_cover"
    ? await client.rpc("sportmap_report_game_cover", { cover_key: id, report_reason: reason })
    : kind === "direct_message" && /^[1-9]\d{0,17}$/.test(id)
      ? await client.rpc("sportmap_report_direct_message", { message_id: id, report_reason: reason })
      : await client.rpc("sportmap_report_content", { content_kind: kind, content_id: id, report_reason: reason });
  if (error) return "failed";
  return data === "saved" || data === "limited" ? data : "failed";
}
