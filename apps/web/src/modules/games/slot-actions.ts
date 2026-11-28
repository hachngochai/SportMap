"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { allowsAuthMutation, createAuthClient } from "@/modules/auth/server";
import { positions } from "./positions";
import type { SlotStatus } from "./slot-service";
import { recordPilotGameStep } from "./pilot-journeys";
import { cyclingEntryFromForm, cyclingEntryIssues } from "./cycling/entry";
import { poolMinimumFromForm } from "./swimming/admission";

const gameId = z.string().regex(/^[a-zA-Z0-9-]{1,80}$/);
const operation = z.enum(["request", "withdraw", "claim", "reconfirm", "approve", "reject", "move_group", "approve_ride", "decline_ride"]);
const playerId = z.uuid();
const status = z.enum(["pending", "confirmed", "rejected", "withdrawn", "waitlisted", "offered", "expired", "needs_reconfirmation", "schedule_changed", "stale", "forbidden", "full", "unavailable", "position_required", "position_already_selected", "rating_required", "pair_required", "pair_release_required", "pair_confirmed_waiting", "billiards_consent_required", "activity_group_required", "activity_group_full", "activity_group_selected", "activity_group_saved", "swimming_minimum_required", ...cyclingEntryIssues]);

export type SlotActionState = { status: SlotStatus | z.infer<typeof status> | "sign_in" | "error" };

export async function changeSlot(_previous: SlotActionState | null, form: FormData): Promise<SlotActionState> {
  if (!(await allowsAuthMutation())) return { status: "forbidden" };
  const client = await createAuthClient({ writeCookies: true });
  if (!client) return { status: "forbidden" };

  const targetGame = gameId.safeParse(form.get("gameId"));
  const revision = z.string().regex(/^\d{1,10}$/).transform(Number).pipe(z.number().max(2147483647)).safeParse(form.get("revision"));
  const action = operation.safeParse(form.get("operation"));
  if (!targetGame.success || !action.success || !revision.success) return { status: "error" };
  const { data: { user } } = await client.auth.getUser();
  if (!user) return { status: "sign_in" };

  const input = { target_game_id: targetGame.data, expected_revision: revision.data };
  let result;
  if ((action.data === "request" || action.data === "reconfirm") && form.has("cycling_entry_bike")) {
    const entry = cyclingEntryFromForm(form);
    const group = z.uuid().nullable().safeParse(form.get("chosen_group"));
    if (!entry.success) return { status: "cycling_entry_required" };
    if (!group.success) return { status: "activity_group_required" };
    result = await client.rpc("sportmap_set_cycling_entry", {
      target_game: targetGame.data, expected_revision: revision.data, target_bike: entry.data.bike, uses_electric: entry.data.electric,
      arrival_mode: entry.data.arrival, chosen_group: group.data, operation: action.data,
    });
  }
  else if ((action.data === "request" || action.data === "reconfirm") && form.has("pool_minimum_terms")) {
    const minimum = poolMinimumFromForm(form);
    const chosen = z.uuid().nullable().safeParse(form.get("chosen_group"));
    if (!minimum.success) return { status: "swimming_minimum_required" };
    if (!chosen.success) return { status: "activity_group_required" };
    result = await client.rpc("sportmap_set_pool_entry", {
      target_game: targetGame.data, expected_revision: revision.data, agreed_minimum: minimum.data,
      chosen_group: chosen.data, operation: action.data,
    });
  }
  else if (action.data === "move_group" || ((action.data === "request" || action.data === "reconfirm") && form.has("chosen_group"))) {
    const picked = z.uuid().safeParse(form.get("chosen_group"));
    if (!picked.success) return { status: "activity_group_required" };
    result = await client.rpc("sportmap_set_activity_group", { ...input, chosen_group: picked.data,
      operation: action.data === "move_group" ? "move" : action.data });
  }
  else if ((action.data === "request" || action.data === "reconfirm") && form.get("billiards_agree") === "on") {
    result = await client.rpc("sportmap_accept_billiards_slot", { ...input, operation: action.data });
  }
  else if (action.data === "request") {
    const position = z.enum(positions).optional().safeParse(form.get("position") || undefined);
    if (!position.success) return { status: "position_required" };
    result = position.data
      ? await client.rpc("sportmap_request_slot_v2", { ...input, target_position: position.data })
      : await client.rpc("sportmap_request_slot", input);
  }
  else if (action.data === "claim") result = await client.rpc("sportmap_claim_waitlist", input);
  else if (action.data === "reconfirm") result = await client.rpc("sportmap_reconfirm_slot", input);
  else if (action.data === "withdraw") result = await client.rpc("sportmap_withdraw_slot", input);
  else if (action.data === "approve_ride" || action.data === "decline_ride") {
    const player = playerId.safeParse(form.get("playerId"));
    const token = z.uuid().safeParse(form.get("cycling_review_token"));
    if (!player.success || !token.success) return { status: "error" };
    result = await client.rpc("sportmap_review_cycling_reconfirmation", {
      target_game: targetGame.data, expected_revision: revision.data, target_player: player.data,
      expected_token: token.data, approve: action.data === "approve_ride",
    });
    revalidatePath("/notifications");
  }
  else {
    const player = playerId.safeParse(form.get("playerId"));
    if (!player.success) return { status: "error" };
    result = await client.rpc("sportmap_decide_slot", {
      ...input, target_player_id: player.data, approve: action.data === "approve",
    });
  }
  const parsed = status.safeParse(result.data);
  if (result.error || !parsed.success) return { status: "error" };
  if (action.data === "request" && (parsed.data === "pending" || parsed.data === "waitlisted")) {
    await recordPilotGameStep(client, targetGame.data, form.get("pilotMarker"), "request");
  }

  revalidatePath("/");
  revalidatePath("/my-games");
  revalidatePath("/games/" + targetGame.data);
  return { status: parsed.data };
}
