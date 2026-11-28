"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { sessionLocationsEnabled } from "@/config/session-locations";
import { mutationClient } from "@/modules/auth/guard";
import { discoveryCountryCode } from "@/modules/map/country-config";
import { handoverCommand, handoverOutcome } from "./handover";
import { sportGroupsEnabled } from "./service";

export async function updateGroupHandover(form: FormData) {
  const group = z.uuid().safeParse(form.get("group"));
  if (!group.success) redirect("/groups");
  const path = "/groups/" + group.data;
  const toPanel = (status: string) => path + "?handover=" + status + "#group-handover";
  const command = handoverCommand.safeParse(Object.fromEntries(form));
  if (!command.success) redirect(toPanel("invalid"));
  const [groups, locations, client] = await Promise.all([sportGroupsEnabled(), sessionLocationsEnabled(), mutationClient()]);
  if (!groups || !locations || !client) redirect(toPanel("unavailable"));
  const value = command.data;
  const result = await client.rpc("sportmap_manage_group_handover", {
    country: discoveryCountryCode(), target_group: group.data, offer_key: value.offer,
    operation: value.operation, member_key: value.operation === "offer" ? value.member : null,
  });
  const status = result.error ? "error" : handoverOutcome.safeParse(result.data).data ?? "error";
  if (status === "offered" || status === "saved") {
    revalidatePath("/groups");
    revalidatePath(path);
    revalidatePath("/notifications");
  }
  redirect(toPanel(status));
}
