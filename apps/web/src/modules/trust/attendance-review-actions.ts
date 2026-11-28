"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { sessionLocationsEnabled } from "@/config/session-locations";
import { mutationClient } from "@/modules/auth/guard";
import { fileAttendanceCase, reviewAttendanceCase, attendanceCaseOutcome, type AttendanceCaseOutcome } from "./attendance-review";

export async function submitAttendanceCase(_previous: AttendanceCaseOutcome | null, form: FormData): Promise<AttendanceCaseOutcome> {
  const rawGame = form.get("game");
  if (typeof rawGame !== "string" || !/^[a-zA-Z0-9-]{1,80}$/.test(rawGame)) redirect("/my-games");
  const path = "/games/" + rawGame + "/attendance";
  const noteText = form.get("note");
  const input = fileAttendanceCase.safeParse({ ...Object.fromEntries(form), note: typeof noteText === "string" ? noteText.trim() : null });
  if (!input.success) return "invalid";
  const [client, enabled] = await Promise.all([mutationClient(), sessionLocationsEnabled()]);
  if (!client || !enabled) return "unavailable";
  const { game, request, kind, note } = input.data;
  const result = await client.rpc("sportmap_file_attendance_case", { target_game: game, request_id: request, case_kind: kind, note });
  const status = result.error ? "error" : attendanceCaseOutcome.safeParse(result.data).data ?? "error";
  if (status === "saved") {
    revalidatePath(path);
    revalidatePath("/moderation");
    revalidatePath("/account");
    redirect(path + "?case=saved#attendance-review");
  }
  return status;
}

export async function resolveAttendanceCase(form: FormData) {
  const noteText = form.get("note");
  const input = reviewAttendanceCase.safeParse({ ...Object.fromEntries(form), note: typeof noteText === "string" ? noteText.trim() : null });
  const [client, enabled] = await Promise.all([mutationClient(), sessionLocationsEnabled()]);
  if (!input.success || !client || !enabled) redirect("/moderation?attendance=invalid#attendance-cases");
  const result = await client.rpc("sportmap_review_attendance_case", {
    case_id: input.data.case, decision: input.data.decision, note: input.data.note,
  });
  const status = result.error ? "error" : attendanceCaseOutcome.safeParse(result.data).data ?? "error";
  if (status === "saved") {
    revalidatePath("/moderation");
    revalidatePath("/notifications");
    revalidatePath("/account");
  }
  redirect("/moderation?attendance=" + status + "#attendance-cases");
}
