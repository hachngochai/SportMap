"use server";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { mutationClient } from "@/modules/auth/guard";
import { times } from "@/modules/players/types";
import { sessionLocationsEnabled } from "@/config/session-locations";
import { footballMatchIntensity } from "@/modules/groups/football-match";
import { teamMatchFormats, teamMatchSport } from "@/modules/groups/team-match";

import { intentDestination, intentPurposes, isSwimmingInformation } from "./destination";
const slug = z.string().regex(/^[a-z0-9-]{1,80}$/);
export async function createIntent(_previous: "failed" | "limited" | null, form: FormData): Promise<"failed" | "limited"> {
  const client = await mutationClient();
  const input = z.object({ request_id: z.uuid(), target_sport: slug, target_city: slug, intent_text: z.string().trim().min(1).max(500), preferred: z.enum(times), target_purpose: z.enum(intentPurposes) }).safeParse({
    request_id: form.get("requestId"), target_sport: form.get("sport"), target_city: form.get("city"),
    intent_text: form.get("description"), preferred: form.get("time"), target_purpose: form.get("purpose") ?? "session",
  });
  if (!client || !input.success) return "failed";
  const { target_purpose, ...post } = input.data;
  const swimmingInformation = isSwimmingInformation(target_purpose);
  if (swimmingInformation && (post.target_sport !== "swimming" || !await sessionLocationsEnabled())) return "failed";
  const opponent = target_purpose === "opponent";
  const versionedOpponent = opponent && await sessionLocationsEnabled();
  // The older football form has no match terms. A stale V5 submission must
  // not silently save a different post through the older endpoint.
  if (opponent && !versionedOpponent && (post.target_sport !== "football" ||
    ["format", "intensity", "team"].some(field => form.has(field)))) return "failed";
  const createOpponent = () => {
    const sport = teamMatchSport.safeParse(post.target_sport);
    const terms = z.object({ format_id: z.string(), intensity: footballMatchIntensity, target_team: z.uuid().nullable() }).safeParse({
      format_id: form.get("format"), intensity: form.get("intensity"), target_team: form.get("team") || null,
    });
    if (!sport.success || !terms.success || !teamMatchFormats(sport.data).some(format => format.id === terms.data.format_id)) return null;
    return client.rpc("sportmap_create_team_opponent_intent_v2", { ...post, ...terms.data });
  };
  const result = versionedOpponent ? await createOpponent() : await client.rpc("sportmap_create_play_intent_v2", input.data);
  if (!result) return "failed";
  const { data, error } = result;
  if (error || data !== "saved") return data === "limited" ? "limited" : "failed";
  revalidatePath("/intents");
  const destination = input.data.target_purpose === "opponent"
    ? "/intents?" + new URLSearchParams({ city: post.target_city, sport: post.target_sport, purpose: "opponent" })
    : swimmingInformation ? "/intents?" + new URLSearchParams({ sport: "swimming", purpose: target_purpose })
    : form.get("returnTo");
  redirect(intentDestination(destination, "saved"));
}

export async function updateIntent(form: FormData) {
  const client = await mutationClient();
  const id = z.uuid().safeParse(form.get("id"));
  const operation = z.enum(["interest", "withdraw", "cancel", "convert", "edit", "extend"]).safeParse(form.get("operation"));
  if (!client || !id.success || !operation.success) redirect(intentDestination(form.get("returnTo"), "error"));
  let result;
  if (operation.data === "convert") {
    const game = slug.safeParse(form.get("game"));
    if (!game.success) redirect(intentDestination(form.get("returnTo"), "error"));
    result = await client.rpc("sportmap_convert_play_intent", { target_intent: id.data, target_game: game.data });
  } else if (operation.data === "edit") {
    const fields = z.object({ intent_text: z.string().trim().min(1).max(500), preferred: z.enum(times) })
      .safeParse({ intent_text: form.get("description"), preferred: form.get("time") });
    if (!fields.success) redirect(intentDestination(form.get("returnTo"), "error"));
    result = await client.rpc("sportmap_edit_play_intent", { target_intent: id.data, ...fields.data });
  } else if (operation.data === "extend") {
    result = await client.rpc("sportmap_extend_play_intent", { target_intent: id.data });
  } else if (operation.data === "cancel") {
    result = await client.rpc("sportmap_cancel_play_intent", { target_intent: id.data });
  } else {
    result = await client.rpc("sportmap_set_intent_interest", { target_intent: id.data, wants_to_play: operation.data === "interest" });
  }
  revalidatePath("/intents");
  redirect(intentDestination(form.get("returnTo"), !result.error && result.data === "saved" ? "saved" : "error"));
}
