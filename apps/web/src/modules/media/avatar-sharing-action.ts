"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { mutationClient } from "@/modules/auth/guard";

export async function setAvatarSharing(_previous: "saved" | "failed" | null, form: FormData): Promise<"saved" | "failed"> {
  if (process.env.SPORTMAP_FINDER_AVATAR_ENABLED !== "true") return "failed";
  const id = z.uuid().safeParse(form.get("request"));
  const enable = form.get("enable");
  if (!id.success || (enable !== "true" && enable !== "false")) return "failed";
  const client = await mutationClient();
  if (!client) return "failed";
  const { data } = await client.rpc("sportmap_set_avatar_sharing", { expected_request: id.data, enable: enable === "true" });
  revalidatePath("/account");
  revalidatePath("/account/edit");
  revalidatePath("/players");
  return data === "saved" ? "saved" : "failed";
}
