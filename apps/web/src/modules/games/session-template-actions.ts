"use server";

import { revalidatePath } from "next/cache";
import { aaEnabled } from "@/config/aa";
import { sessionLocationsEnabled } from "@/config/session-locations";
import { allowsAuthMutation, createAuthClient } from "@/modules/auth/server";
import { discoveryCountryCode } from "@/modules/map/country-config";
import { templateGameId, templateId } from "./session-template-path";

type TemplateOutcome = "saved" | "removed" | "error";

export async function changeSessionTemplate(_previous: TemplateOutcome | null, form: FormData): Promise<TemplateOutcome> {
  const operation = form.get("operation");
  const id = (operation === "save" ? templateGameId : templateId).safeParse(form.get("id"));
  if (!id.success || (operation !== "save" && operation !== "remove") || !await allowsAuthMutation()) return "error";
  const [aa, enabled, client] = await Promise.all([aaEnabled(), sessionLocationsEnabled(), createAuthClient({ writeCookies: true })]);
  if (!aa || !enabled || !client) return "error";
  const target_country = discoveryCountryCode();
  const result = operation === "save"
    ? await client.rpc("sportmap_save_session_template", { target_country, source_game: id.data })
    : await client.rpc("sportmap_remove_session_template", { target_country, template_id: id.data });
  const expected = operation === "save" ? "saved" : "removed";
  if (result.error || result.data !== expected) return "error";
  revalidatePath("/games/templates");
  return expected;
}
