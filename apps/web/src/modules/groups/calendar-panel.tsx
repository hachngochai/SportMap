import Link from "next/link";
import { groupCalendarVi as copy } from "@/i18n/group-calendar-vi";
import { groupsVi } from "@/i18n/groups-vi";
import { GroupCalendarForm, GroupCalendarSubmit } from "./calendar-form";
import type { CalendarOccurrence, GroupCalendar, PrivateOccurrenceAttendees } from "./calendar";

const field = "min-h-11 w-full min-w-0 rounded-lg border border-slate-300 bg-white px-3 py-2";
const label = "grid gap-1 text-sm font-medium";
const dayNumbers = [1, 2, 3, 4, 5, 6, 7];

function ChangeOccurrence({ event, group, today }: { event: CalendarOccurrence; group: string; today: string }) {
  return <div className="grid gap-3 border-t border-slate-200 pt-3">
    <GroupCalendarForm group={group} operation="occurrence" version={event.version} requestId={crypto.randomUUID()}>
      <input type="hidden" name="target_occurrence" value={event.id} />
      <input type="hidden" name="expected_game_revision" value={event.gameRevision ?? ""} />
      <input type="hidden" name="choice" value="move" />
      <label className={label}>{copy.starts}
        <input className={field} type="datetime-local" name="new_local_start" required min={today + "T00:00"}
          defaultValue={event.localDate + "T" + event.localTime} />
      </label>
      <label className={label}>{copy.reason}
        <input className={field} name="reason" required minLength={3} maxLength={160} placeholder={copy.reasonPlaceholder} />
      </label>
      <GroupCalendarSubmit>{copy.saveOne}</GroupCalendarSubmit>
    </GroupCalendarForm>
    <details className="rounded-lg border border-slate-200 px-3">
      <summary className="min-h-11 cursor-pointer py-3 text-sm font-semibold">{copy.cancelOne}</summary>
      <p className="text-sm text-slate-700">{copy.cancelHelp}</p>
      <GroupCalendarForm group={group} operation="occurrence" version={event.version} requestId={crypto.randomUUID()}>
        <input type="hidden" name="target_occurrence" value={event.id} />
        <input type="hidden" name="expected_game_revision" value={event.gameRevision ?? ""} />
        <input type="hidden" name="choice" value="cancel" />
        <label className={label}>{copy.reason}
          <input className={field} name="reason" required minLength={3} maxLength={160} />
        </label>
        <div className="pb-3"><GroupCalendarSubmit secondary>{copy.cancelOne}</GroupCalendarSubmit></div>
      </GroupCalendarForm>
    </details>
  </div>;
}

export function CalendarPanel({ group, calendar, selected, attendees }: {
  group: string; calendar: GroupCalendar; selected?: string; attendees?: PrivateOccurrenceAttendees;
}) {
  const path = "/groups/" + group;
  const format = new Intl.DateTimeFormat("vi-VN", { dateStyle: "medium", timeStyle: "short", timeZone: calendar.timeZone });
  const effective = calendar.effectiveOn < calendar.today ? calendar.today : calendar.effectiveOn;
  return <section id="calendar" aria-labelledby="group-calendar-title" className="my-4 min-w-0 scroll-mt-24 rounded-xl border border-slate-200 bg-white p-4">
    <h2 id="group-calendar-title" className="text-xl font-bold">{copy.heading}</h2>
    <p className="mt-2 text-sm text-slate-700">
      {calendar.weekdays.map(day => groupsVi.weekdays[day - 1]).join(", ")} · {calendar.time}
    </p>
    {calendar.version > 0 && <p className="mt-1 text-sm text-slate-700">
      {copy.currentStart} <time dateTime={calendar.effectiveOn}>{calendar.effectiveOn}</time>
      {calendar.endsOn && <> · {copy.currentEnd} <time dateTime={calendar.endsOn}>{calendar.endsOn}</time></>}
    </p>}
    {calendar.canEdit && <details className="mt-2 rounded-lg border border-slate-200 px-3">
      <summary className="min-h-11 cursor-pointer py-3 text-sm font-semibold">{copy.rule}</summary>
      <p className="text-sm text-slate-700">{copy.window}</p>
      <GroupCalendarForm group={group} operation="series" version={calendar.version} requestId={crypto.randomUUID()}>
        <fieldset className="grid grid-cols-2 gap-1 sm:grid-cols-3">
          <legend className="text-sm font-medium">{copy.days}</legend>
          {dayNumbers.map(day => <label key={day} className="flex min-h-11 cursor-pointer items-center gap-2 rounded-lg bg-slate-50 px-2 text-sm">
            <input type="checkbox" name="days" value={day} defaultChecked={calendar.weekdays.includes(day)} className="size-4" />
            {groupsVi.weekdays[day - 1]}
          </label>)}
        </fieldset>
        <div className="grid grid-cols-2 gap-2">
          <label className={label}>{copy.from}<input className={field} name="from_day" type="date" min={calendar.today} defaultValue={effective} required /></label>
          <label className={label}>{groupsVi.time}<input className={field} name="start_time" type="time" defaultValue={calendar.time} required /></label>
        </div>
        <label className={label}>{copy.ends}
          <input className={field} name="end_day" type="date" min={calendar.today} defaultValue={calendar.endsOn ?? ""} />
        </label>
        <div className="pb-3"><GroupCalendarSubmit>{copy.saveSeries}</GroupCalendarSubmit></div>
      </GroupCalendarForm>
    </details>}
    <h3 className="mt-4 font-semibold">{copy.upcoming}</h3>
    {!calendar.events.length && <p className="mt-2 text-sm text-slate-700">{groupsVi.noUpcoming}</p>}
    <ul className="mt-2 grid gap-2">
      {calendar.events.map(event => <li key={event.id} className="grid gap-2 rounded-lg bg-slate-50 p-3">
        <div className="flex flex-wrap items-center justify-between gap-1">
          <div className="text-sm">
            <time className="font-semibold" dateTime={event.startsAt}>{format.format(new Date(event.startsAt))}</time>
            {(event.cancelled || event.explicit) && <p className="mt-1 text-slate-700">{event.cancelled ? groupsVi.cancelled : copy.separate}</p>}
            {event.reason && <p className="mt-1 wrap-anywhere text-slate-700">
              {event.reason === "series" ? copy.seriesReason : event.reason === "cancelled" ? copy.cancelledReason : event.reason}
            </p>}
          </div>
          {calendar.canEdit && !event.cancelled && <Link prefetch={false} className="sm-action-link min-h-11"
            href={event.id === selected ? path + "#calendar" : path + "?occurrence=" + event.id + "#calendar"}>
            {event.id === selected ? copy.backCalendar : copy.editOne}
          </Link>}
        </div>
        {calendar.canEdit && !event.cancelled && event.id === selected && <>
          {attendees === "unavailable" ? <p role="alert" className="text-sm">{copy.attendeesUnavailable}</p> :
            attendees && <div className="grid gap-2 text-sm">
              <h4 className="font-semibold">{copy.attendees}</h4>
              {attendees.length ? <ul className="list-disc space-y-1 wrap-anywhere pl-5">
                {attendees.map((alias, index) => <li key={index}>{alias}</li>)}
              </ul> : <p>{copy.noAttendees}</p>}
              <Link prefetch={false} className="filter-button justify-self-start" href={`/games/new?occurrence=${event.id}`}>
                {groupsVi.publishOccurrence}
              </Link>
            </div>}
          <ChangeOccurrence key={event.version} event={event} group={group} today={calendar.today} />
        </>}
      </li>)}
    </ul>
  </section>;
}
