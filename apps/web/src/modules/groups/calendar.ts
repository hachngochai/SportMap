import { z } from "zod";
import { outdoorText } from "../games/outdoor-route.ts";

const weekday = z.number().int().min(1).max(7);
const weekdays = z.array(weekday).min(1).max(7).refine(days => new Set(days).size === days.length);
const clock = z.string().regex(/^(?:[01]\d|2[0-3]):[0-5]\d$/);
const date = z.iso.date();
const version = z.number().int().min(0).max(2147483647);
const fromForm = z.string().regex(/^\d{1,10}$/).transform(Number).pipe(version);
const shortDateTime = z.iso.datetime({ local: true, precision: -1 }).regex(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/);

const calendarOccurrence = z.object({
  id: z.uuid(), version, startsAt: z.iso.datetime({ offset: true }),
  localDate: date, localTime: clock, explicit: z.boolean(), gameRevision: version.nullable(), cancelled: z.boolean(), reason: z.string().nullable(),
});
export const groupCalendar = z.object({
  version, timeZone: z.string(), today: date, canEdit: z.boolean(), weekdays, time: clock, effectiveOn: date,
  endsOn: date.nullable(), events: z.array(calendarOccurrence),
});
export type GroupCalendar = z.infer<typeof groupCalendar>;
export type CalendarOccurrence = z.infer<typeof calendarOccurrence>;
export const privateOccurrenceAttendees = z.array(z.string());
export type PrivateOccurrenceAttendees = z.infer<typeof privateOccurrenceAttendees> | "unavailable" | null;
export const linkedGroupSchedule = z.object({ edit: z.object({ group: z.uuid(), occurrence: z.uuid() }).nullable() });
export type LinkedGroupSchedule = z.infer<typeof linkedGroupSchedule>;

const base = { target_group: z.uuid(), expected_version: fromForm, request_id: z.uuid() };
const changeCommand = z.discriminatedUnion("operation", [
  z.object({ ...base, operation: z.literal("series"), from_day: date, start_time: clock,
    end_day: date.nullable(), days: weekdays }).refine(fields => fields.end_day === null || fields.end_day >= fields.from_day),
  z.object({ ...base, operation: z.literal("occurrence"), target_occurrence: z.uuid(), expected_game_revision: fromForm.nullable(),
    reason: outdoorText(160, 3), choice: z.enum(["move", "cancel"]), new_local_start: shortDateTime.nullable()
  }).refine(fields => fields.choice === "cancel" ? fields.new_local_start === null : fields.new_local_start !== null)
    .transform(({ choice: _choice, ...fields }) => fields),
]);

export function readGroupCalendarForm(form: FormData) {
  const command = Object.fromEntries(form);
  return changeCommand.safeParse({
    ...command, days: form.getAll("days").map(value => typeof value === "string" && /^[1-7]$/.test(value) ? Number(value) : NaN),
    end_day: form.get("end_day") || null, expected_game_revision: form.get("expected_game_revision") || null,
    reason: typeof command.reason === "string" ? command.reason.trim() : null,
    new_local_start: form.get("choice") === "cancel" ? null : command.new_local_start ?? null,
  });
}

export const calendarOutcome = z.enum(["saved", "rescheduled", "unchanged", "stale", "invalid", "unavailable", "conflict"]);
export type CalendarStatus = z.infer<typeof calendarOutcome> | "error";
