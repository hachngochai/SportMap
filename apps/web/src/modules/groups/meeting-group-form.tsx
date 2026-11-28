"use client";

import { startTransition, useActionState } from "react";
import { groupsVi as copy } from "@/i18n/groups-vi";
import { SessionPlaceFields } from "@/modules/games/session-place-fields";
import type { Country } from "@/modules/map/country";
import { GroupScheduleFields } from "./group-schedule-fields";
import { createMeetingGroup } from "./meeting-group-action";
import type { MeetingGroupSport } from "./meeting-group";

export function MeetingGroupForm({ request, country, sports, selected, source, city }: {
  request: string; country: Country; sports: { id: MeetingGroupSport; label: string }[];
  selected?: MeetingGroupSport; source?: string; city?: string;
}) {
  const [error, submit, pending] = useActionState(createMeetingGroup, null);
  return <form action={submit} className="mt-5 grid max-w-2xl gap-4" onSubmit={event => {
    event.preventDefault();
    if (pending) return;
    const submission = new FormData(event.currentTarget);
    startTransition(() => submit(submission));
  }}>
    <input type="hidden" name="request" value={request} />
    <input type="hidden" name="source" value={source ?? ""} />
    <input type="hidden" name="location_kind" value="meeting" />
    {source && <input type="hidden" name="sport" value={selected} />}
    <fieldset disabled={pending} className="grid min-w-0 gap-4">
      {source ? <p className="text-sm font-semibold">{sports.find(sport => sport.id === selected)?.label}</p> : <label className="field-label">
        {copy.sport}
        <select name="sport" defaultValue={selected}>{sports.map(sport => <option key={sport.id} value={sport.id}>{sport.label}</option>)}</select>
      </label>}
      <label className="field-label">{copy.name}<input name="name" required minLength={2} maxLength={48} /></label>
      <GroupScheduleFields />
      <SessionPlaceFields kind="meeting" country={country} initialCity={city} />
    </fieldset>
    {error && <p role="alert" className="text-sm font-medium text-rose-800">{copy.meeting.errors[error]}</p>}
    <button type="submit" className="primary-button justify-self-start" disabled={pending} aria-busy={pending}>{copy.meeting.save}</button>
  </form>;
}
