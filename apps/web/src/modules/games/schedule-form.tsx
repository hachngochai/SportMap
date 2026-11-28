"use client";

import { startTransition, useActionState, useEffect, useRef, useState } from "react";
import { unstable_rethrow } from "next/navigation";
import Link from "next/link";
import { participationVi } from "@/i18n/participation-vi";
import { sessionLocationVi as locationCopy } from "@/i18n/session-location-vi";
import { billiardsV5Vi } from "@/i18n/billiards-v5-vi";
import { uxV3Vi as v3 } from "@/i18n/ux-v3-vi";
import dynamic from "next/dynamic";
import type { VenueChoice } from "./venue-picker";
import type { CreationCatalog } from "./creation-service";
import { rescheduleGame, type ScheduleStatus } from "./schedule-actions";
import { UnsavedFormGuard } from "@/app/unsaved-form";
import { SportDomainEditor } from "./sport-domain-editor";
import type { SportAssessment } from "./sport-domain";
import { nonCatalogLocationKind, type StoredSessionLocation } from "./session-location";
import { SessionPlaceFields } from "./session-place-fields";
import type { LinkedGroupSchedule } from "../groups/calendar";

const VenuePicker = dynamic(() => import("./venue-picker").then(m => m.VenuePicker), {
  loading: () => <p role="status">{v3.venuePending}</p>,
});
const field = "min-h-11 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 font-normal";

async function submitSchedule(previous: ScheduleStatus | null, form: FormData) {
  try {
    return await rescheduleGame(previous, form);
  } catch (error) {
    unstable_rethrow(error);
    return "error" as const;
  }
}

type LocationOptions = {
  current: StoredSessionLocation;
  catalog: CreationCatalog;
  requestId: string;
};

export function ScheduleForm({ gameId, revision, venueId, startsAt, venues, aa = false, sportId, domain, locations, lockFormat, derivedAssessment, startLabel, groupSchedule }: {
  gameId: string;
  revision: number;
  venueId: string;
  startsAt: string;
  venues: CreationCatalog["venues"];
  aa?: boolean;
  sportId: string;
  domain?: SportAssessment | null;
  locations?: LocationOptions;
  lockFormat?: boolean;
  derivedAssessment?: boolean;
  startLabel?: string;
  groupSchedule?: LinkedGroupSchedule;
}) {
  const [progressiveStatus, progressiveAction, progressivePending] = useActionState(rescheduleGame, null);
  const [clientStatus, action, clientPending] = useActionState(submitSchedule, null);
  const status = clientStatus ?? progressiveStatus;
  const pending = clientPending || progressivePending;
  const [catalogVenue, setCatalogVenue] = useState<VenueChoice | null>(locations?.catalog.initialVenue ?? null);
  const [picker, setPicker] = useState(false);
  const opener = useRef<HTMLButtonElement>(null);
  const [selected, setSelected] = useState(venues.some(({ id }) => id === venueId) ? venueId : "");
  const [confirmed, setConfirmed] = useState(false);
  const nonCatalogKind = nonCatalogLocationKind(sportId);
  const [kind, setKind] = useState<"keep" | "catalog" | "meeting" | "facility">(
    locations?.current.available ? "keep" : venues.length ? "catalog" : nonCatalogKind,
  );
  const selector = useRef<HTMLSelectElement>(null);
  const venue = venues.find(({ id }) => id === selected);
  const copy = participationVi.schedule;
  const labels = participationVi.create;
  const locationInvalid = status === "invalid_location" || status === "incompatible_billiards_table";
  useEffect(() => { if (locationInvalid) selector.current?.focus(); }, [locationInvalid]);

  if (!locations && !venues.length) return <p className="mt-4 text-sm">{labels.empty}</p>;
  const zone = locations
    ? (kind === "catalog" && catalogVenue?.timeZone) || locations.catalog.country.timeZone
    : venue?.timeZone;

  return (
    <form id="schedule-form" action={progressiveAction} onReset={event => event.preventDefault()}
      onSubmit={event => {
        event.preventDefault();
        if (pending) return;
        const form = new FormData(event.currentTarget);
        startTransition(() => action(form));
      }} className="mt-6 grid gap-4">
      <UnsavedFormGuard />
      <input type="hidden" name="target_game_id" value={gameId} />
      <input type="hidden" name="expected_revision" value={revision} />
      {locations && <section className="grid gap-2" aria-label={locationCopy.heading}>
        <input type="hidden" name="request_id" value={locations.requestId} />
        <p className="text-sm font-semibold">{locations.current.name} · {locations.current.address}</p>
        {locations.current.kind !== "catalog" && <p className="text-sm">{locationCopy.labels[locations.current.kind]}</p>}
        {!locations.current.available && <p className="text-sm">{locationCopy.closed}</p>}
        <label className="grid gap-1 text-sm font-semibold">
          {locationCopy.heading}
          <select ref={selector} className={field} name="location_kind" value={kind} aria-invalid={locationInvalid}
            aria-describedby={locationInvalid ? "schedule-location-error" : undefined}
            onChange={event => {
              const next = event.target.value;
              setKind(next === "keep" || next === "catalog" ? next : nonCatalogKind);
            }}>
            {locations.current.available && <option value="keep">{locationCopy.keep}</option>}
            <option value="catalog">{locationCopy.kind.catalog}</option>
            <option value={nonCatalogKind}>{locationCopy.kind[nonCatalogKind]}</option>
          </select>
        </label>
        {kind !== "keep" && kind !== "catalog" && <SessionPlaceFields kind={kind} country={locations.catalog.country}
          initialCity={locations.current.cityId} initial={locations.current.kind === kind ? locations.current : undefined} />}
        {locationInvalid && <p id="schedule-location-error" role="alert" className="text-sm text-red-800">{
          status==="incompatible_billiards_table"?billiardsV5Vi.revision.incompatible:locationCopy.invalid
        }</p>}
      </section>}
      {locations && kind === "catalog" && <>
        <input type="hidden" name="target_venue_id" value={catalogVenue?.id ?? ""} />
        {catalogVenue && <p className="text-sm">{catalogVenue.name} · {catalogVenue.area}</p>}
        <button ref={opener} type="button" className="filter-button justify-self-start" onClick={() => setPicker(true)}>
          {catalogVenue ? v3.changeVenue : v3.chooseVenue}
        </button>
        {picker && <VenuePicker sportId={sportId} country={locations.catalog.country} selected={catalogVenue}
          sports={locations.catalog.sports} returnFocus={opener.current} onCancel={() => setPicker(false)}
          onConfirm={next => { setCatalogVenue(next); setPicker(false); }} />}
      </>}
      {!locations && <label className="grid gap-2 text-sm font-semibold">{labels.venue}
        <select className={field} name="target_venue_id" required value={selected} onChange={event => setSelected(event.target.value)}>
          <option value="">{locationCopy.kind.catalog}</option>
          {venues.map(({ id, label }) => <option key={id} value={id}>{label}</option>)}
        </select>
      </label>}
      <label className="grid gap-2 text-sm font-semibold">{startLabel ?? labels.start} ({zone})
        <input required className={field} name="local_start" type="datetime-local" defaultValue={startsAt} readOnly={!!groupSchedule} />
      </label>
      {groupSchedule&&(groupSchedule.edit
        ? <Link prefetch={false} className="sm-action-link min-h-11 justify-self-start"
          href={"/groups/"+groupSchedule.edit.group+"?occurrence="+groupSchedule.edit.occurrence+"#calendar"}>{copy.groupCalendar}</Link>
        : <p className="text-sm text-slate-700">{copy.groupContact}</p>)}
      {aa && (derivedAssessment ? <input type="hidden" name="game_domain" value={JSON.stringify(domain ?? null)} />
        : <SportDomainEditor optional sportId={sportId} name="game_domain" initial={domain} lockFormat={lockFormat} />)}
      <label className="flex min-h-11 items-center gap-2 text-sm">
        <input required type="checkbox" name="confirm" checked={confirmed} onChange={event => setConfirmed(event.target.checked)} />{copy.confirm}
      </label>
      <button type="submit" className="primary-button justify-self-start" disabled={pending || status === "stale"}>{copy.submit}</button>
      {status && status !== "invalid_location" && status !== "incompatible_billiards_table"
        && <p role="status" className="text-sm text-slate-700">{copy.messages[status]}</p>}
    </form>
  );
}
