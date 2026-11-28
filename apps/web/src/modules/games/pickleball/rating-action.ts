"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { sessionLocationsEnabled } from "@/config/session-locations";
import { mutationClient } from "@/modules/auth/guard";
import { duprRating, parseDuprMilli } from "./plan";
import { pickleballRatingPath, pickleballRatingType } from "./ratings";

const input = z.object({
  target_type: pickleballRatingType,
  expected_version: z.string().regex(/^\d{1,10}$/).transform(Number).pipe(z.number().max(2147483646)),
  request_id: z.uuid(),
});
const response = z.enum(["saved", "invalid", "stale", "forbidden"]);
export type RatingActionState = z.infer<typeof response> | "error";

export async function savePickleballRating(_current: RatingActionState | null, form: FormData): Promise<RatingActionState> {
  const parsed = input.safeParse({
    target_type: form.get("type"),
    expected_version: form.get("version"),
    request_id: form.get("requestId"),
  });
  const value = duprRating.nullable().safeParse(form.get("nr") === "on" ? null : parseDuprMilli(form.get("rating")));
  if (!parsed.success || !value.success) return "invalid";
  if (!await sessionLocationsEnabled()) return "forbidden";
  const client = await mutationClient();
  if (!client) return "forbidden";
  const result = await client.rpc("sportmap_save_pickleball_rating", { ...parsed.data, rating_value: value.data });
  const outcome = response.safeParse(result.data);
  if (result.error || !outcome.success) return "error";
  if (outcome.data !== "saved") return outcome.data;
  revalidatePath("/account/pickleball-rating");
  const game = z.string().regex(/^[a-zA-Z0-9-]{1,80}$/).safeParse(form.get("game"));
  const url = new URL(pickleballRatingPath(game.data), "http://localhost");
  url.searchParams.set("saved", parsed.data.target_type);
  redirect(url.pathname + url.search + "#" + parsed.data.target_type);
}
