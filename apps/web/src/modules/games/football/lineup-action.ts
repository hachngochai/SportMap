"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { mutationClient } from "@/modules/auth/guard";
import { sessionLocationsEnabled } from "@/config/session-locations";
import { footballAssignments, footballLineupCommand, footballSideCommand, footballSideSuccess } from "./lineup";

const outcome = z.enum(["saved", "stale", "invalid", "forbidden", "unavailable", "consent"]);
const moveError = z.enum(["stale", "invalid", "forbidden", "unavailable", "full"]);
export type LineupError = Exclude<z.infer<typeof outcome>, "saved"> | "error";
export type FootballSideError = z.infer<typeof moveError> | "error";

export async function saveFootballLineup(_state: LineupError | null, form: FormData): Promise<LineupError> {
  const target = footballLineupCommand.safeParse(Object.fromEntries(form));
  if (!target.success) return "invalid";
  const picks: Record<string, FormDataEntryValue> = {};
  for (const [name, value] of form) {
    if (!name.startsWith("seat-") || value === "") continue;
    const key = name.slice(5);
    if (!/^[a-f0-9]{64}$/.test(key) || Object.hasOwn(picks, key)) return "invalid";
    picks[key] = value;
  }
  const assignments = footballAssignments.safeParse(picks);
  if (!assignments.success) return "invalid";

  const client = await mutationClient();
  if (!client || !await sessionLocationsEnabled()) return "forbidden";
  const result = await client.rpc("sportmap_save_football_lineup", { ...target.data, assignments: assignments.data });
  const status = outcome.safeParse(result.data);
  if (result.error || !status.success) return "error";
  if (status.data !== "saved") return status.data;
  const path = `/games/${target.data.target_game}/lineup`;
  revalidatePath(path);
  redirect(path + "?saved=1");
}

export async function manageFootballSide(_state: FootballSideError | null, form: FormData): Promise<FootballSideError> {
  const target = footballSideCommand.safeParse(Object.fromEntries(form));
  if (!target.success) return "invalid";
  const client = await mutationClient();
  if (!client || !await sessionLocationsEnabled()) return "forbidden";
  const args = target.data.operation === "offer" ? target.data : {
    ...target.data, expected_version: null, member_seat: null, new_side: null,
  };
  const { data, error } = await client.rpc("sportmap_manage_football_side", args);
  if (error) return "error";
  const failure = moveError.safeParse(data);
  if (failure.success) return failure.data;
  const success = footballSideSuccess.safeParse(data);
  if (!success.success) return "error";
  const path = `/games/${target.data.target_game}/lineup`;
  revalidatePath(path);
  revalidatePath("/notifications");
  redirect(path + "?move=" + success.data);
}
