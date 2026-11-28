"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { mutationClient } from "@/modules/auth/guard";
import { sessionLocationsEnabled } from "@/config/session-locations";
import { guestPosition, guestSeatOutcome, type GuestSeatOutcome } from "./guest-seats";
import { cyclingEntryFromForm } from "./cycling/entry";
import { poolMinimumFromForm } from "./swimming/admission";

const gameId = z.string().regex(/^[a-zA-Z0-9-]{1,80}$/);
const target = {
  target_game: gameId,
  expected_revision: z.string().regex(/^\d{1,10}$/).transform(Number).pipe(z.number().int().max(2147483647)),
  seat_id: z.uuid(),
};
const hostInput = z.discriminatedUnion("operation", [
  z.object({ ...target, operation: z.literal("reserve"), guest_alias: z.string().trim().min(1).max(60), guest_position: guestPosition.nullable() }),
  z.object({ ...target, operation: z.literal("release") }),
  z.object({ ...target, operation: z.literal("share"), link_token: z.uuid() }),
]);

export type GuestFormState = { status: GuestSeatOutcome; invitePath?: string };

export async function manageGuestSeat(_previous: GuestFormState | null, form: FormData): Promise<GuestFormState> {
  const data = hostInput.safeParse({ ...Object.fromEntries(form), guest_position: form.get("guest_position") || null });
  if (!data.success) return { status: "invalid" };
  const client = await mutationClient();
  if (!client || !await sessionLocationsEnabled()) return { status: "forbidden" };
  const { operation, ...input } = data.data;
  const response = await client.rpc(operation === "reserve" ? "sportmap_reserve_guest_seat"
    : operation === "release" ? "sportmap_release_guest_seat" : "sportmap_link_guest_seat", input);
  const result = guestSeatOutcome.safeParse(response.data);
  if (response.error || !result.success) return { status: "error" };
  if (result.data !== "saved" && result.data !== "released") return { status: result.data };
  const path = "/games/" + input.target_game;
  revalidatePath(path + "/guests");
  if (operation === "share" && data.data.operation === "share") {
    return { status: result.data, invitePath: path + "/guest#" + data.data.link_token };
  }
  revalidatePath(path);
  revalidatePath("/my-games");
  return { status: result.data };
}

export async function claimGuestSeat(_previous: GuestSeatOutcome | null, form: FormData): Promise<GuestSeatOutcome> {
  const input = z.object({ target_game: gameId, link_token: z.uuid(), chosen_group: z.uuid().optional() }).safeParse(Object.fromEntries(form));
  if (!input.success) return "invalid";
  const client = await mutationClient();
  if (!client || !await sessionLocationsEnabled()) return "forbidden";
  const { chosen_group, ...target } = input.data;
  const ride = form.has("cycling_entry_bike") ? cyclingEntryFromForm(form) : null;
  const minimum = form.has("pool_minimum_terms") ? poolMinimumFromForm(form) : null;
  if (ride && !ride.success) return "cycling_entry_required";
  if (minimum && !minimum.success) return "swimming_minimum_required";
  const response = minimum?.success
    ? await client.rpc("sportmap_claim_pool_guest_seat", { ...target, agreed_minimum: minimum.data, chosen_group: chosen_group ?? null })
    : ride?.success
    ? await client.rpc("sportmap_claim_cycling_guest_seat", {
      ...target, target_bike: ride.data.bike, uses_electric: ride.data.electric, chosen_group: chosen_group ?? null,
    }) : chosen_group
    ? await client.rpc("sportmap_claim_activity_guest_seat", { ...target, chosen_group })
    : await client.rpc("sportmap_claim_guest_seat", target);
  const result = guestSeatOutcome.safeParse(response.data);
  if (response.error || !result.success) return "error";
  if (result.data === "linked") {
    revalidatePath("/my-games");
    revalidatePath("/games/" + input.data.target_game);
  }
  return result.data;
}
