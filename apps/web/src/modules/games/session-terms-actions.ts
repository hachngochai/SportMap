"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { mutationClient } from "@/modules/auth/guard";
import { sessionLocationsEnabled } from "@/config/session-locations";
import { sessionFeeFromForm, sessionTerms } from "./session-terms";

const status = z.enum(["rescheduled", "corrected", "unchanged", "stale", "invalid", "forbidden", "unavailable", "error"]);
export type SessionTermsOutcome = z.infer<typeof status>;

export async function saveSessionTerms(_previous: SessionTermsOutcome | null, form: FormData): Promise<SessionTermsOutcome> {
  const request = z.object({
    target_game: z.string().regex(/^[a-zA-Z0-9-]{1,80}$/),
    expected_revision: z.string().regex(/^\d{1,10}$/).transform(Number).pipe(z.number().max(2147483647)),
    request_id: z.uuid(),
    expected_terms: z.string().max(4000),
  }).safeParse(Object.fromEntries(form));
  if (!request.success) return "invalid";
  const fee = sessionFeeFromForm(form);
  if (!fee.success) return "invalid";
  const title = form.get("title");
  const terms = sessionTerms.safeParse({
    title: typeof title === "string" ? title.trim() : title,
    description: form.get("description"),
    fee: fee.data,
  });
  if (!terms.success) return "invalid";
  const { expected_terms: raw, ...target } = request.data;
  let snapshot: unknown;
  try { snapshot = JSON.parse(raw); } catch { return "invalid"; }
  const expected = sessionTerms.safeParse(snapshot);
  if (!expected.success) return "invalid";
  if (JSON.stringify(expected.data.fee) !== JSON.stringify(terms.data.fee) && form.get("confirm_fee") !== "on") return "invalid";

  const client = await mutationClient();
  if (!client || !await sessionLocationsEnabled()) return "forbidden";
  const response = await client.rpc("sportmap_update_session_terms", { ...target, terms: terms.data, expected_terms: expected.data });
  const parsed = status.safeParse(response.data);
  if (response.error || !parsed.success) return "error";
  if (parsed.data === "corrected" || parsed.data === "rescheduled") {
    revalidatePath("/games/" + target.target_game);
    revalidatePath("/games/" + target.target_game + "/edit");
    revalidatePath("/");
    revalidatePath("/my-games");
  }
  return parsed.data;
}
