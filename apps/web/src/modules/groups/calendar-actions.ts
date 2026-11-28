"use server";

import { revalidatePath } from "next/cache";
import { sessionLocationsEnabled } from "@/config/session-locations";
import { mutationClient } from "@/modules/auth/guard";
import { discoveryCountryCode } from "@/modules/map/country-config";
import { sportGroupsEnabled } from "./service";
import { calendarOutcome, readGroupCalendarForm, type CalendarStatus } from "./calendar";

export async function updateGroupCalendar(_previous: CalendarStatus | null, form: FormData): Promise<CalendarStatus> {
  const command = readGroupCalendarForm(form);
  if (!command.success) return "invalid";
  const client = await mutationClient();
  if (!client || !await sportGroupsEnabled() || !await sessionLocationsEnabled()) return "unavailable";
  const country = discoveryCountryCode();
  let result;
  if (command.data.operation === "series") {
    const { operation: _operation, ...fields } = command.data;
    result = await client.rpc("sportmap_save_group_series", { country, ...fields });
  } else {
    const { operation: _operation, ...fields } = command.data;
    result = await client.rpc("sportmap_change_group_occurrence", { country, ...fields });
  }
  const status = calendarOutcome.safeParse(result.data);
  if (result.error || !status.success) return "error";
  if (["saved", "rescheduled"].includes(status.data)) {
    revalidatePath("/groups/" + command.data.target_group);
    revalidatePath("/groups");
    revalidatePath("/my-games");
    revalidatePath("/notifications");
  }
  return status.data;
}
