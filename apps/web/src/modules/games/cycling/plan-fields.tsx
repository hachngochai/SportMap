"use client";

import { useState } from "react";
import { cyclingV5Vi as copy } from "@/i18n/cycling-v5-vi";
import { OutdoorRouteFields, outdoorField as field } from "../outdoor-route-fields";
import {
  bikeDefaults, rideBikes, rideElectrical, rideFormat, rideFormatForProgram, rideFormats, rideGear, rideSpeedBases,
  rideSupport, rideTechnicalLevels, rideTerrains, type CyclingPlan, type RideFormat, type RideProgram, type RideRange, type RideSpeedGroup,
} from "./plan";

type SpeedKind = NonNullable<CyclingPlan["speed"]>["kind"] | "none";
type GroupDraft = { id: string; initial?: RideSpeedGroup };
const newGroup = (): GroupDraft => ({ id: crypto.randomUUID() });

function SpeedFields({ prefix, initial }: { prefix: string; initial?: RideRange }) {
  return <div className="grid grid-cols-2 gap-2">
    <label className="grid min-w-0 gap-1 text-sm">{copy.low}
      <input name={prefix + "_low"} inputMode="decimal" className={field} pattern="[0-9]{1,2}([.,][0-9])?" required
        defaultValue={initial ? initial.low / 10 : undefined} />
    </label>
    <label className="grid min-w-0 gap-1 text-sm">{copy.high}
      <input name={prefix + "_high"} inputMode="decimal" className={field} pattern="[0-9]{1,2}([.,][0-9])?" required
        defaultValue={initial ? initial.high / 10 : undefined} />
    </label>
  </div>;
}

function RidingGroupFields({ group, index, remove }: { group: GroupDraft; index: number; remove?: () => void }) {
  const prefix = "ride_" + group.id;
  const initial = group.initial;
  return <fieldset className="grid min-w-0 gap-2 rounded-lg border border-slate-200 bg-slate-50 p-3">
    <legend className="px-1 text-sm font-semibold">{copy.rideGroup(index + 1)}</legend>
    <input type="hidden" name="ride_group" value={group.id} />
    <label className="grid gap-1 text-sm font-semibold">{copy.groupLabel}
      <input name={prefix + "_label"} className={field} required minLength={2} maxLength={48} defaultValue={initial?.label} />
    </label>
    <SpeedFields prefix={prefix} initial={initial?.range} />
    <label className="grid gap-1 text-sm">{copy.groupDistance}
      <input name={prefix + "_distance"} className={field} inputMode="decimal" pattern="[0-9]{1,4}([.,][0-9]{1,3})?"
        defaultValue={initial?.distanceMeters ? initial.distanceMeters / 1000 : undefined} />
    </label>
    <label className="grid gap-1 text-sm">{copy.groupLead}
      <input name={prefix + "_lead"} className={field} maxLength={80} defaultValue={initial?.lead} />
    </label>
    <label className="grid gap-1 text-sm">{copy.groupQuota}
      <input name={prefix + "_quota"} className={field} type="number" min={1} max={100} defaultValue={initial?.quota ?? undefined} />
    </label>
    {remove && <button type="button" className="filter-button justify-self-start" onClick={remove}>{copy.removeGroup}</button>}
  </fieldset>;
}

function CyclingSpeedFields({ initial }: { initial?: CyclingPlan["speed"] }) {
  const [kind, setKind] = useState<SpeedKind>(initial?.kind ?? "none");
  const [groups, setGroups] = useState<GroupDraft[]>(() => initial?.kind === "groups"
    ? initial.groups.map(group => ({ id: group.id, initial: group })) : []);
  return <div className="grid gap-2">
    <label className="grid gap-1 text-sm font-semibold">{copy.speedMode}
      <select name="ride_speed_kind" className={field} value={kind} onChange={event => {
        const selected = event.target.value;
        if (selected === "groups" && !groups.length) setGroups([newGroup(), newGroup()]);
        if (selected === "none" || selected === "range" || selected === "groups") setKind(selected);
      }}>
        <option value="none">{copy.speedModes.none}</option>
        <option value="range">{copy.speedModes.range}</option>
        <option value="groups">{copy.speedModes.groups}</option>
      </select>
    </label>
    <fieldset disabled={kind === "none"} className={kind === "none" ? "hidden" : "grid min-w-0"}>
      <label className="grid gap-1 text-sm font-semibold">{copy.speedBasis}
        <select name="ride_speed_basis" className={field} defaultValue={initial?.basis ?? "rolling"}>
          {rideSpeedBases.map(basis => <option value={basis} key={basis}>{copy.speedBases[basis]}</option>)}
        </select>
      </label>
    </fieldset>
    <fieldset disabled={kind !== "range"} className={kind === "range" ? "grid min-w-0" : "hidden"}>
      <SpeedFields prefix="ride_speed" initial={initial?.kind === "range" ? initial.range : undefined} />
    </fieldset>
    {groups.length > 0 && <fieldset disabled={kind !== "groups"} className={kind === "groups" ? "grid min-w-0 gap-2" : "hidden"}>
      {groups.map((group, index) => <RidingGroupFields key={group.id} group={group} index={index}
        remove={groups.length > 2 ? () => setGroups(current => current.filter(item => item.id !== group.id)) : undefined} />)}
      {groups.length < 6 && <button type="button" className="filter-button justify-self-start"
        onClick={() => setGroups(current => [...current, newGroup()])}>{copy.addGroup}</button>}
    </fieldset>}
  </div>;
}

function CyclingLogistics({ initial, invalid }: { initial?: CyclingPlan; invalid?: boolean }) {
  const [rental, setRental] = useState(!!initial?.rental);
  return <details className="rounded-lg border border-slate-200 p-3" open={invalid || undefined}>
    <summary className="min-h-11 cursor-pointer py-2 text-sm font-semibold">{copy.logistics}</summary>
    <div className="grid gap-3">
      <fieldset className="grid gap-x-3 sm:grid-cols-2">
        <legend className="text-sm font-semibold">{copy.gear}</legend>
        {rideGear.map(key => <label key={key} className="flex min-h-11 items-center gap-2 text-sm">
          <input name="ride_gear" type="checkbox" value={key} defaultChecked={initial ? initial.gear.includes(key) : key !== "lights"} />
          {copy.gearItems[key]}
        </label>)}
      </fieldset>
      <label className="grid gap-1 text-sm font-semibold">{copy.support}
        <select name="ride_support" className={field} defaultValue={initial?.support ?? "self"}>
          {rideSupport.map(key => <option key={key} value={key}>{copy.supports[key]}</option>)}
        </select>
      </label>
      <label className="grid gap-1 text-sm">{copy.feeIncludes}
        <input name="ride_fee_includes" className={field} maxLength={180} defaultValue={initial?.feeIncludes} />
      </label>
      <label className="flex min-h-11 items-center gap-2 text-sm">
        <input type="checkbox" name="ride_has_rental" checked={rental} onChange={event => setRental(event.target.checked)} />{copy.rental}
      </label>
      <fieldset disabled={!rental} className={rental ? "grid gap-2" : "hidden"}>
        <label className="grid gap-1 text-sm font-semibold">{copy.rentalName}
          <input name="ride_rental_name" className={field} minLength={2} maxLength={100} required defaultValue={initial?.rental?.name} />
        </label>
        <label className="grid gap-1 text-sm font-semibold">{copy.rentalLink}
          <input type="url" name="ride_rental_link" className={field} maxLength={400} required defaultValue={initial?.rental?.link} />
        </label>
        <label className="grid gap-1 text-sm">{copy.rentalAdvance}
          <input name="ride_rental_advance" className={field} maxLength={160} defaultValue={initial?.rental?.advance} />
        </label>
      </fieldset>
    </div>
  </details>;
}

export function CyclingPlanFields({ program, initial, initialFormat, invalid }: {
  program: RideProgram; initial?: CyclingPlan; initialFormat?: RideFormat; invalid?: boolean;
}) {
  const [format, setFormat] = useState<RideFormat>(initialFormat ?? rideFormatForProgram(program));
  const [waypoint, setWaypoint] = useState(!!initial?.waypoint);
  const [elevation, setElevation] = useState(initial?.elevation?.meters.toString() ?? "");
  const [suggestedDistance, suggestedMinutes] = { social: [18, 90], road: [50, 150], gravel: [35, 180], mtb: [20, 120] }[program];
  return <div className="grid gap-4">
    <input type="hidden" name="ride_program" value={program} />
    <fieldset className="grid min-w-0 gap-3 rounded-lg border border-slate-200 p-3">
      <legend className="px-1 text-sm font-semibold">{copy.heading}</legend>
      {program === "social" ? <label className="grid gap-1 text-sm font-semibold">{copy.format}
        <select name="ride_format" className={field} value={format} onChange={event => setFormat(rideFormat.parse(event.target.value))}>
          {rideFormats.map(key => <option key={key} value={key}>{copy.formats[key]}</option>)}
        </select>
      </label> : <input type="hidden" name="ride_format" value={format} />}
      <div className="grid grid-cols-2 gap-2">
        <label className="grid min-w-0 gap-1 text-sm font-semibold">{copy.distance}
          <input name="ride_distance" className={field} inputMode="decimal" pattern="[0-9]{1,4}([.,][0-9]{1,3})?"
            defaultValue={initial ? initial.distanceMeters / 1000 : suggestedDistance} required aria-invalid={invalid} />
        </label>
        <label className="grid min-w-0 gap-1 text-sm font-semibold">{copy.duration}
          <input name="ride_minutes" className={field} type="number" min={10} max={1440} defaultValue={initial?.expectedMinutes ?? suggestedMinutes} required />
        </label>
      </div>
      <CyclingSpeedFields initial={initial?.speed} />
      <fieldset className="grid gap-x-3 sm:grid-cols-2">
        <legend className="text-sm font-semibold">{copy.bike}</legend>
        {rideBikes.map(bike => <label key={bike} className="flex min-h-11 items-center gap-2 text-sm">
          <input type="checkbox" name="ride_bike" value={bike} defaultChecked={(initial?.bikes ?? bikeDefaults(program)).includes(bike)} />
          {copy.bikes[bike]}
        </label>)}
      </fieldset>
      <label className="grid gap-1 text-sm font-semibold">{copy.electric}
        <select name="ride_electric" className={field} defaultValue={initial?.electric ?? "allowed"}>
          {rideElectrical.map(key => <option key={key} value={key}>{copy.electrical[key]}</option>)}
        </select>
      </label>
      <label className="grid gap-1 text-sm font-semibold">{copy.terrain}
        <select name="ride_terrain" className={field} defaultValue={initial?.terrain ?? "unknown"}>
          {rideTerrains.map(key => <option key={key} value={key}>{copy.terrains[key]}</option>)}
        </select>
      </label>
      <fieldset disabled={format === "road"} className={format === "road" ? "hidden" : "grid"}>
        <label className="grid gap-1 text-sm font-semibold">{copy.technical}
          <select name="ride_technical" className={field} defaultValue={initial?.technical ?? "uneven"}>
            {rideTechnicalLevels.map(key => <option key={key} value={key}>{copy.technicalLevels[key]}</option>)}
          </select>
        </label>
      </fieldset>
      <label className="flex min-h-11 items-center gap-2 text-sm">
        <input type="checkbox" name="ride_beginner" defaultChecked={initial?.firstGroupRide ?? program === "social"} />{copy.beginner}
      </label>
    </fieldset>
    <OutdoorRouteFields initial={initial?.route} invalid={invalid} oneWayContent={<label className="grid gap-1 text-sm font-semibold">{copy.returnTrip}
      <input name="ride_return" className={field} minLength={3} maxLength={200} defaultValue={initial?.returnTrip} required />
    </label>} />
    <details className="rounded-lg border border-slate-200 p-3" open={invalid || undefined}>
      <summary className="min-h-11 cursor-pointer py-2 text-sm font-semibold">{copy.arrival}</summary>
      <div className="grid gap-2">
        <label className="flex min-h-11 items-center gap-2 text-sm">
          <input type="checkbox" name="ride_has_waypoint" checked={waypoint} onChange={event => setWaypoint(event.target.checked)} />{copy.allowWaypoint}
        </label>
        <fieldset disabled={!waypoint} className={waypoint ? "grid gap-2" : "hidden"}>
          <label className="grid gap-1 text-sm font-semibold">{copy.arrival}
            <input name="ride_waypoint" className={field} minLength={2} maxLength={160} defaultValue={initial?.waypoint?.label} required />
          </label>
          <label className="grid gap-1 text-sm font-semibold">{copy.arrivalDelay}
            <input name="ride_waypoint_after" className={field} type="number" min={1} max={1439} defaultValue={initial?.waypoint?.afterStartMinutes} required />
          </label>
        </fieldset>
        <label className="grid gap-1 text-sm">{copy.rest}
          <input name="ride_rest" className={field} maxLength={180} defaultValue={initial?.rest} />
        </label>
        <label className="grid gap-1 text-sm">{copy.elevation}
          <input name="ride_elevation" className={field} type="number" min={0} max={18000} value={elevation}
            onChange={event => setElevation(event.target.value)} />
        </label>
        {elevation !== "" && <label className="grid gap-1 text-sm font-semibold">{copy.elevationSource}
          <input name="ride_elevation_source" className={field} minLength={3} maxLength={160} required defaultValue={initial?.elevation?.source} />
        </label>}
      </div>
    </details>
    <CyclingLogistics initial={initial} invalid={invalid} />
    {invalid && <p role="alert" className="text-sm text-rose-800">{copy.invalid}</p>}
  </div>;
}
