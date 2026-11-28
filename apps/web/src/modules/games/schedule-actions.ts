"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { allowsAuthMutation, createAuthClient } from "@/modules/auth/server";
import {aaEnabled} from "@/config/aa";
import {assessmentSchema} from "./sport-domain";
import {parseSessionLocationForm,type SessionLocation} from "./session-location";
import {sessionLocationsEnabled} from "@/config/session-locations";

const inputs = z.object({
  target_game_id: z.string().regex(/^[a-zA-Z0-9-]{1,80}$/),
  expected_revision: z.string().regex(/^\d{1,10}$/).transform(Number).pipe(z.number().max(2147483647)),
  target_venue_id: z.string().trim().max(160).nullable(),
  local_start: z.iso.datetime({local:true,precision:-1}).regex(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/),
  confirm: z.literal("on"),
});
const outcomes = z.enum(["unchanged", "forbidden", "invalid", "unavailable", "stale", "rescheduled", "invalid_location", "incompatible_billiards_table", "linked_group_time"]);
export type ScheduleStatus = Exclude<z.infer<typeof outcomes>, "rescheduled"> | "error";

export async function rescheduleGame(_previous: ScheduleStatus | null, form: FormData): Promise<ScheduleStatus> {
  if (!(await allowsAuthMutation())) return "forbidden";
  const client = await createAuthClient({ writeCookies: true });
  if (!client) return "forbidden";
  const parsed = inputs.safeParse(Object.fromEntries(Object.keys(inputs.shape).map((key) => [key, form.get(key)])));
  if (!parsed.success) return "invalid";

  const { data: { user } } = await client.auth.getUser();
  if (!user) return "forbidden";

  const { target_venue_id, confirm: _confirm, ...parameters } = parsed.data;
  const aa=await aaEnabled();let domain=null;
  if(aa){try{const raw=form.get("game_domain");if(typeof raw!=="string"||raw.length>6000)return "invalid";const value=JSON.parse(raw);if(value!==null){const parsed=assessmentSchema.safeParse(value);if(!parsed.success)return "invalid";domain=parsed.data;}}catch{return "invalid";}}
  const enabled = aa && await sessionLocationsEnabled();
  if (!enabled && !target_venue_id) return "invalid";
  let location: SessionLocation | null = null;
  if (enabled && form.get("location_kind") !== "keep") {
    const requested = parseSessionLocationForm(form);
    if (!requested.success) return "invalid_location";
    location = requested.data;
  }
  const requestId = z.uuid().safeParse(form.get("request_id"));
  if (enabled && !requestId.success) return "invalid";
  const response = enabled
    ? await client.rpc("sportmap_reschedule_session", { ...parameters, request_id: requestId.data, location, game_domain: domain })
    : await client.rpc(aa?"sportmap_reschedule_game_v2":"sportmap_reschedule_game",
      {...parameters, target_venue_id, ...(aa?{game_domain:domain}:{})});
  if (response.error?.code === "23514") {
    return response.error.message === "group_occurrence_time_uses_calendar" ? "linked_group_time" : "invalid";
  }
  const result = outcomes.safeParse(response.data);
  if (response.error || !result.success) return "error";
  if (result.data !== "rescheduled") return result.data;

  revalidatePath("/");
  revalidatePath("/my-games");
  revalidatePath("/games/" + parameters.target_game_id);
  redirect("/my-games?rescheduled=1");
}
