"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { mutationClient } from "@/modules/auth/guard";
import { publicCoversEnabled } from "./public-game";

const slug = z.string().regex(/^[a-zA-Z0-9-]{1,80}$/);

export async function requestCoverPublication(form: FormData) {
  const game = slug.safeParse(form.get("game"));
  if (!game.success) redirect("/my-games");
  const version = z.uuid().safeParse(form.get("version"));
  const publish = form.get("publish");
  const target = `/games/${game.data}/cover`;
  const client = publicCoversEnabled() ? await mutationClient() : null;
  if (!client || !version.success || (publish !== "true" && publish !== "false")
    || (publish === "true" && form.get("consent") !== "on")) redirect(target + "?publication=error");
  const { data } = await client.rpc("sportmap_request_cover_publication", {
    target_game: game.data, version_key: version.data, publish: publish === "true",
  });
  revalidatePath(`/games/${game.data}`);
  redirect(target + (data === "saved" ? "?publication=saved" : "?publication=error"));
}

export async function reviewCoverPublication(form: FormData) {
  const version = z.uuid().safeParse(form.get("version"));
  const approve = form.get("approve");
  const client = publicCoversEnabled() ? await mutationClient() : null;
  if (!client || !version.success || (approve !== "true" && approve !== "false")) redirect("/moderation?error=1");
  const { data } = await client.rpc("sportmap_review_cover_publication", { version_key: version.data, approve: approve === "true" });
  revalidatePath("/moderation");
  redirect(data === "saved" ? "/moderation?saved=1" : "/moderation?error=1");
}
