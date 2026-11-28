"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { sessionLocationsEnabled } from "@/config/session-locations";
import { mutationClient } from "@/modules/auth/guard";
import { handoverCommand, handoverOutcome } from "@/modules/groups/handover";
import { gameHandoverId } from "./handover";

const revision = z.string().regex(/^\d{1,10}$/).transform(Number).pipe(z.number().max(2147483647));

export async function updateGameHandover(form: FormData) {
  const game = gameHandoverId.safeParse(form.get("game"));
  if (!game.success) redirect("/my-games");
  const path = "/games/" + game.data;
  const resultPath = path + "/handover?result=";
  const command = handoverCommand.safeParse(Object.fromEntries(form));
  const expected = revision.safeParse(form.get("revision"));
  if (!command.success || !expected.success) redirect(resultPath + "invalid");
  const [enabled, client] = await Promise.all([sessionLocationsEnabled(), mutationClient()]);
  if (!enabled || !client) redirect(resultPath + "unavailable");

  const value = command.data;
  const result = await client.rpc("sportmap_manage_game_handover", {
    target_game: game.data, expected_revision: expected.data, offer_key: value.offer, operation: value.operation,
    member_key: value.operation === "offer" ? value.member : null,
  });
  const status = result.error ? "error" : handoverOutcome.safeParse(result.data).data ?? "error";
  if (status === "saved" || status === "offered") {
    revalidatePath(path);
    revalidatePath("/my-games");
    revalidatePath("/notifications");
    if (value.operation === "accept") revalidatePath("/");
  }
  redirect(resultPath + status);
}
