"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { mutationClient } from "@/modules/auth/guard";
import { discoveryCountryCode } from "@/modules/map/country-config";
import { sportGroupsEnabled } from "./service";
import { sessionLocationsEnabled } from "@/config/session-locations";

const uuid = z.uuid();
const id = z.string().regex(/^[a-z0-9-]{1,80}$/);
const versionField = z.string().regex(/^\d{1,10}$/).transform(Number).pipe(z.number().max(2147483647)).optional();
const command = z.discriminatedUnion("operation", [
  z.object({
    operation: z.literal("create"),
    request: uuid, kind: z.enum(["regular", "club", "team"]), name: z.string().trim().min(2).max(48),
    venue: id, sport: id, day: z.coerce.number().int().min(1).max(7), seats: z.coerce.number().int().min(2).max(50),
    time: z.string().regex(/^(?:[01]\d|2[0-3]):[0-5]\d$/), source: z.union([uuid, z.literal("")]),
  }),
  z.object({ operation: z.literal("join"), code: uuid, alias: z.string().trim().min(2).max(32) }),
  z.object({ operation: z.enum(["approve", "remove", "cancel_occurrence"]), group: uuid, item: uuid }),
  z.object({ operation: z.enum(["leave", "generate", "rotate"]), group: uuid }),
  z.object({ operation: z.enum(["attend", "withdraw_seat"]), item: uuid,
    revision: versionField, occurrence_version: versionField }),
  z.object({
    operation: z.literal("invite"), request: uuid, group: uuid, code: uuid,
    start: z.string().regex(/^\d{4}-\d{2}-\d{2}T(?:[01]\d|2[0-3]):[0-5]\d$/),
  }),
  z.object({ operation: z.enum(["accepted", "declined", "withdrawn", "cancelled"]), item: uuid }),
]);

export async function updateGroup(form: FormData) {
  const input = command.safeParse(Object.fromEntries(form));
  const source = uuid.safeParse(form.get("source"));
  const opponent = uuid.safeParse(form.get("opponent"));
  const sport = id.safeParse(form.get("sport"));
  const filters = new URLSearchParams();
  if (source.success) filters.set("from_intent", source.data);
  if (opponent.success) filters.set("opponent", opponent.data);
  if (sport.success) filters.set("sport", sport.data);
  if (form.get("kind") === "team") filters.set("kind", "team");
  const returnTo = "/groups?" + (filters.size ? filters + "&" : "");
  if (!input.success) redirect(returnTo + "result=invalid");
  const client = (await sportGroupsEnabled()) ? await mutationClient() : null;
  if (!client) redirect(returnTo + "result=unavailable");
  const value = input.data;
  const country = discoveryCountryCode();
  const result = await (() => {
    switch (value.operation) {
      case "create":
        return client.rpc("sportmap_create_sport_group", { country, request_id: value.request, group_kind: value.kind, group_name: value.name,
          venue: value.venue, sport: value.sport, day_of_week: value.day, start_time: value.time, seats: value.seats, from_intent: value.source || null });
      case "join":
        return client.rpc("sportmap_request_group_membership", { country, code: value.code, nickname: value.alias });
      case "attend":
      case "withdraw_seat":
        if (value.occurrence_version !== undefined) return client.rpc("sportmap_rsvp_group_occurrence", {
          country, occurrence: value.item, expected_occurrence_version: value.occurrence_version,
          expected_game_revision: value.revision ?? null, attending: value.operation === "attend",
        });
        return value.revision === undefined
          ? client.rpc("sportmap_set_group_rsvp", { country, occurrence: value.item, attending: value.operation === "attend" })
          : client.rpc("sportmap_set_group_rsvp_v2", { country, occurrence: value.item, attending: value.operation === "attend", expected_revision: value.revision });
      case "invite":
        return client.rpc("sportmap_send_team_invite", { country, request_id: value.request, from_team: value.group, code: value.code, local_start: value.start });
      case "accepted":
      case "declined":
      case "withdrawn":
      case "cancelled":
        return client.rpc("sportmap_answer_team_invite", { country, invite: value.item, answer: value.operation });
      default:
        return client.rpc("sportmap_manage_sport_group", { country, target_group: value.group, operation: value.operation, item_key: "item" in value ? value.item : null });
    }
  })();
  const status = ["saved", "invalid", "unavailable", "limited", "full", "stale"].find(status => status === result.data) ?? "unavailable";
  if (status === "saved") {
    revalidatePath("/groups");
    revalidatePath("/my-games");
    revalidatePath("/notifications");
  }
  if (status==="saved" && value.operation==="create" && value.sport==="tennis" && value.kind!=="team" && await sessionLocationsEnabled())
    redirect("/groups/" + value.request);
  redirect((status === "saved" && !opponent.success ? "/groups?" : returnTo) + "result=" + status);
}
