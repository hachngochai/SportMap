"use client";

import { useState, type ReactNode } from "react";
import { outdoorRouteVi as copy } from "@/i18n/outdoor-route-vi";
import { regroupModes, routeShapes, type OutdoorRoute } from "./outdoor-route";

export const outdoorField = "min-h-11 w-full min-w-0 rounded-lg border border-slate-300 bg-white px-3 py-2";

function PlaceField({ name, label, max, initial, required }: {
  name: string; label: string; max: number; initial?: string; required?: boolean;
}) {
  return <label className="grid gap-1 text-sm font-semibold">{label}
    <input name={name} maxLength={max} required={required} defaultValue={initial} className={outdoorField} />
  </label>;
}

export function OutdoorRouteFields({ initial, invalid, oneWayContent }: {
  initial?: OutdoorRoute; invalid?: boolean; oneWayContent?: ReactNode;
}) {
  const [shape, setShape] = useState<OutdoorRoute["shape"]>(initial?.shape ?? "loop");
  const [regroup, setRegroup] = useState<OutdoorRoute["regroup"]>(initial?.regroup ?? "own-pace");
  return <fieldset className="grid gap-3 rounded-lg border border-slate-200 p-3">
    <legend className="px-1 text-sm font-semibold">{copy.route}</legend>
    <label className="grid gap-1 text-sm font-semibold">{copy.gather}
      <input name="route_gather" type="number" min={0} max={180} defaultValue={initial?.gatherBefore ?? 10}
        aria-invalid={invalid} className={outdoorField} required />
    </label>
    <label className="grid gap-1 text-sm font-semibold">{copy.shape}
      <select name="route_shape" className={outdoorField} value={shape}
        onChange={event => setShape(routeShapes.find(value => value === event.target.value) ?? "loop")}>
        {routeShapes.map(value => <option key={value} value={value}>{copy.shapes[value]}</option>)}
      </select>
    </label>
    <fieldset disabled={shape !== "one-way"} className={shape === "one-way" ? "grid gap-3" : "hidden"}>
      <PlaceField name="route_finish" label={copy.finish} max={160} initial={initial?.finish} required />
      {oneWayContent}
    </fieldset>
    <fieldset disabled={shape !== "out-and-back"} className={shape === "out-and-back" ? "grid" : "hidden"}>
      <PlaceField name="route_turnaround" label={copy.turnaround} max={160} initial={initial?.turnaround} />
    </fieldset>
    <PlaceField name="route_landmark" label={copy.landmark} max={180} initial={initial?.landmark} />
    <label className="grid gap-1 text-sm font-semibold">{copy.routeLink}
      <input type="url" name="route_link" maxLength={400} className={outdoorField} defaultValue={initial?.link ?? undefined} />
      <span className="text-xs font-normal text-slate-600">{copy.routeLinkHint}</span>
    </label>
    <label className="grid gap-1 text-sm font-semibold">{copy.regroup}
      <select name="route_regroup" className={outdoorField} value={regroup}
        onChange={event => setRegroup(regroupModes.find(value => value === event.target.value) ?? "own-pace")}>
        {regroupModes.map(value => <option key={value} value={value}>{copy.regroups[value]}</option>)}
      </select>
    </label>
    <fieldset disabled={regroup !== "wait"} className={regroup === "wait" ? "grid" : "hidden"}>
      <PlaceField name="route_regroup_at" label={copy.regroupAt} max={160} initial={initial?.regroupAt} required />
    </fieldset>
    <details open={regroup === "no-drop" ? true : undefined} className="grid gap-2">
      <summary className="min-h-11 cursor-pointer py-2 text-sm font-semibold">{copy.organization}</summary>
      {regroup === "no-drop" && <p className="mb-2 text-xs text-slate-600">{copy.noDropHelp}</p>}
      <div className="grid gap-3">
        <PlaceField name="route_leader" label={copy.leader} max={80} initial={initial?.leader} required={regroup === "no-drop"} />
        <PlaceField name="route_sweep" label={copy.sweep} max={80} initial={initial?.sweep} required={regroup === "no-drop"} />
        <PlaceField name="route_return_early" label={copy.returnEarly} max={200} initial={initial?.returnEarly} required={regroup === "no-drop"} />
      </div>
    </details>
  </fieldset>;
}
