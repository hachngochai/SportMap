"use server";

import {revalidatePath} from "next/cache";
import {redirect} from "next/navigation";
import {v6Capabilities} from "@/config/v6";
import {mutationClient} from "@/modules/auth/guard";
import {readSessionBoundary} from "@/modules/auth/server";
import {goals, type Preferences} from "@/modules/preferences/appearance";

async function setPreference(boundary: string | null, desired: boolean | null, lower: string | null, clear: boolean, goal?: Preferences["goal"]) {
  if (!(await v6Capabilities()).enabled || (await readSessionBoundary() ?? null) !== boundary) return false;
  const client = await mutationClient();
  if (!client) return false;
  const result = await client.rpc("sportmap_v6_set_recommendations", {
    desired, lower_sport:lower, clear_less:clear, ...(goal===undefined?{}:{goal_value:goal,replace_goal:true}),
  });
  if (result.data === "saved") revalidatePath("/");
  return result.data === "saved";
}

export async function lowerRecommendation(sport: string, boundary: string | null) {
  if (typeof sport !== "string" || !/^[a-z0-9-]{1,80}$/.test(sport)) return false;
  return setPreference(boundary,null,sport,false);
}

export async function updateRecommendationSettings(boundary: string | null, form: FormData) {
  const goal = form.get("rec_goal") as Preferences["goal"] | "";
  const saved = (!goal || goals.includes(goal)) &&
    await setPreference(boundary,form.has("personalize"),null,form.has("clear_less"),goal||null).catch(() => false);
  redirect("/settings?recommendations=" + (saved ? "saved" : "failed") + "#recommendations");
}
