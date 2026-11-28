"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { mutationClient } from "@/modules/auth/guard";
import { discoveryCountryCode } from "@/modules/map/country-config";
import { groupPhotosAvailable, groupPhotosEnabled, sportGroupsEnabled } from "./service";

const command = z.discriminatedUnion("operation", [
  z.object({ operation: z.literal("profile"), bio: z.string().trim().max(240) }),
  z.object({ operation: z.enum(["assign", "revoke"]), member: z.uuid() }),
  z.object({ operation: z.enum(["consent", "withdraw"]), version: z.uuid() }),
  z.object({ operation: z.literal("report"), version: z.uuid(), reason: z.enum(["image_rights", "sensitive_image", "other"]) }),
]);

export async function updateGroupProfile(form: FormData) {
  const group = z.uuid().safeParse(form.get("group"));
  if (!group.success) redirect("/groups");
  const path = "/groups/" + group.data;
  const input = command.safeParse(Object.fromEntries(form));
  if (!input.success) redirect(path + "?result=invalid");
  const client = await sportGroupsEnabled() ? await mutationClient() : null;
  if (!client) redirect(path + "?result=unavailable");
  const value = input.data;
  const result = await (() => {
    const args = { country: discoveryCountryCode(), target_group: group.data };
    switch (value.operation) {
      case "profile":
        return client.rpc("sportmap_update_group_profile", { ...args, bio: value.bio });
      case "assign":
      case "revoke":
        return client.rpc("sportmap_set_group_schedule_role", { ...args, member_key: value.member, can_manage: value.operation === "assign" });
      case "consent":
      case "withdraw":
        if (!groupPhotosEnabled()) return null;
        return client.rpc("sportmap_consent_group_photo", { target_group: group.data, version_key: value.version, approve: value.operation === "consent" });
      case "report":
        if (!groupPhotosEnabled()) return null;
        return client.rpc("sportmap_report_group_photo", { target_group: group.data, version_key: value.version, reason: value.reason });
    }
  })();
  const status = ["saved", "invalid", "unavailable", "limited"].find(status => status === result?.data) ?? "unavailable";
  redirect((status === "saved" && value.operation === "withdraw" ? "/groups" : path) + "?result=" + status);
}

export async function reviewGroupPhoto(form: FormData) {
  const version = z.uuid().safeParse(form.get("version"));
  const decision = z.enum(["approve", "remove", "dismiss"]).safeParse(form.get("decision"));
  const client = await groupPhotosAvailable() ? await mutationClient() : null;
  if (!version.success || !decision.success || !client) redirect("/moderation?error=1");
  const { data } = await client.rpc("sportmap_review_group_photo", { version_key: version.data, decision: decision.data });
  redirect(data === "saved" ? "/moderation?saved=1" : "/moderation?error=1");
}
