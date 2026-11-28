"use client";

import { useState } from "react";
import { cyclingV5Vi as copy } from "@/i18n/cycling-v5-vi";
import type { CyclingEntryOptions } from "./entry";
import { outdoorField as field } from "../outdoor-route-fields";

export function CyclingEntryFields({ options, guest }: { options: CyclingEntryOptions; guest?: boolean }) {
  const { current } = options;
  const [bike, setBike] = useState(current && options.bikes.includes(current.bike) ? current.bike : "");
  const [electric, setElectric] = useState(current?.electric ?? false);
  const [arrival, setArrival] = useState(current?.arrival === "waypoint" && options.waypoint ? "waypoint" : "start");
  const allowWaypoint = !guest && options.waypoint !== null;
  const allowElectric = options.electric === "allowed" || !guest && options.electric === "host-review";
  return <fieldset className="mb-4 grid min-w-0 gap-2 border-b border-slate-200 pb-3">
    <legend className="mb-2 font-semibold">{copy.entry.heading}</legend>
    {current?.review && <p className="text-sm font-semibold">{current.review === "requested" ? copy.entry.hostPending : copy.entry.declined}</p>}
    <label className="grid gap-1 text-sm font-semibold">{copy.entry.bike}
      <select required name="cycling_entry_bike" value={bike} onChange={event => {
        setBike(options.bikes.find(option => option === event.target.value) ?? "");
      }} className={field}>
        <option value="" disabled>{copy.entry.required}</option>
        {options.bikes.map(item => <option key={item} value={item}>{copy.bikes[item]}</option>)}
      </select>
    </label>
    {allowElectric && <label className="flex min-h-11 items-center gap-2 text-sm">
      <input name="cycling_entry_electric" type="checkbox" checked={electric}
        onChange={event => setElectric(event.target.checked)} />{copy.entry.electric}
    </label>}
    {allowWaypoint ? <label className="grid gap-1 text-sm font-semibold">{copy.entry.choice}
      <select name="cycling_entry_arrival" value={arrival} className={field}
        onChange={event => setArrival(event.target.value === "waypoint" ? "waypoint" : "start")}>
        <option value="start">{copy.entry.start}</option>
        <option value="waypoint">{options.waypoint} · {copy.entry.waypoint}</option>
      </select>
    </label> : <p className="text-sm">{copy.entry.startDefault}</p>}
    {(allowWaypoint && arrival === "waypoint" || allowElectric && electric && options.electric === "host-review")
      && <p className="text-sm text-slate-700">{copy.entry.review}</p>}
  </fieldset>;
}
