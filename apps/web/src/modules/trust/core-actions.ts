"use server";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { mutationClient } from "@/modules/auth/guard";

const slug = z.string().regex(/^[a-zA-Z0-9-]{1,80}$/);
export async function completeGame(form: FormData) {
  const id = slug.safeParse(form.get("game"));
  const client = await mutationClient();
  if (!id.success || !client || form.get("confirm") !== "on") redirect("/my-games");
  const { data, error } = await client.rpc("sportmap_complete_game", { target_game: id.data });
  revalidatePath("/my-games");
  redirect("/games/" + id.data + "/attendance?" + (!error && data === "saved" ? "saved=1" : "error=1"));
}

export async function recordAttendance(form: FormData) {
  const client = await mutationClient();
  const input = z.object({ game: slug, player: z.uuid(), present: z.enum(["true","false"]), note: z.string().trim().max(250) }).safeParse({
    game: form.get("game"), player: form.get("player"), present: form.get("present"), note: form.get("note") ?? "",
  });
  if (!client || !input.success) redirect("/my-games");
  const { data, error } = await client.rpc("sportmap_record_attendance", {
    target_game: input.data.game, target_player: input.data.player,
    present: input.data.present === "true", explanation: input.data.note,
  });
  revalidatePath("/account");
  redirect("/games/" + input.data.game + "/attendance?" + (!error && data === "saved" ? "saved=1" : "error=1"));
}

export async function resolveReport(form: FormData) {
  const client = await mutationClient();
  const id = z.string().regex(/^[1-9][0-9]{0,17}$/).safeParse(form.get("report"));
  const decision = z.enum(["reviewed","dismissed","remove-cover"]).safeParse(form.get("decision"));
  if (!client || !id.success || !decision.success) redirect("/moderation?error=1");
  const { data, error } = decision.data === "remove-cover"
    ? await client.rpc("sportmap_remove_reported_game_cover", { report_id: id.data })
    : await client.rpc("sportmap_resolve_report", { report_id: id.data, decision: decision.data });
  revalidatePath("/moderation");
  redirect(!error && data === "saved" ? "/moderation?saved=1" : "/moderation?error=1");
}
