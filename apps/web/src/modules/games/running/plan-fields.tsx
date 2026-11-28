"use client";

import { useState } from "react";
import { runningV5Vi as copy } from "@/i18n/running-v5-vi";
import { outdoorRouteVi as routeCopy } from "@/i18n/outdoor-route-vi";
import { formatPace } from "../sport-domain";
import { outdoorField as field, OutdoorRouteFields } from "../outdoor-route-fields";
import { isRunningWorkout, runFormats, runSurfaces, type RunFormat, type RunningPlan, type RunPaceGroup, type RunProgram } from "./plan";

type Pace = NonNullable<RunningPlan["pace"]>;
type Distance = Extract<RunningPlan["goal"], { kind: "distance" }>["distance"];

function PaceFields({ prefix, label, pace, required }: { prefix: string; label: string; pace?: Pace | null; required?: boolean }) {
  return <fieldset className="grid min-w-0 grid-cols-2 gap-2">
    <legend className="mb-1 text-sm font-semibold">{label}</legend>
    {(["fast", "slow"] as const).map((speed, index) => <label className="grid min-w-0 gap-1 text-sm" key={speed}>
      {index === 0 ? copy.faster : copy.slower}
      <input name={prefix + "_" + speed} className={field} pattern="[0-9]{1,2}:[0-5][0-9]" placeholder={index === 0 ? "5:30" : "6:15"}
        defaultValue={pace ? formatPace(pace[speed]) : undefined} required={required} />
    </label>)}
  </fieldset>;
}

function DistanceFields({ prefix, distance, required }: { prefix: string; distance?: Distance | null; required?: boolean }) {
  return <div className="grid gap-2 sm:grid-cols-2">
    {(["short", "long"] as const).map((bound, index) => <label className="grid min-w-0 gap-1 text-sm" key={bound}>
      {index === 0 ? copy.distance : copy.distanceUpper}
      <input name={prefix + "_" + bound} className={field} inputMode="decimal" pattern="[0-9]{1,3}([.,][0-9]{1,3})?"
        defaultValue={distance ? distance[bound] / 1000 : undefined} required={index === 0 && required} />
    </label>)}
  </div>;
}

type GroupDraft = { id: string; initial?: RunPaceGroup };
const newGroup = (): GroupDraft => ({ id: crypto.randomUUID() });

function GroupFields({ group, index, onRemove }: { group: GroupDraft; index: number; onRemove?: () => void }) {
  const prefix = "running_" + group.id;
  const data = group.initial;
  return <fieldset className="grid min-w-0 gap-3 rounded-lg border border-slate-200 bg-slate-50 p-3">
    <legend className="px-1 text-sm font-semibold">{copy.newPaceGroup(index + 1)}</legend>
    <input type="hidden" name="running_group" value={group.id} />
    <label className="grid gap-1 text-sm font-semibold">{copy.groupLabel}
      <input name={prefix + "_label"} className={field} minLength={2} maxLength={48} defaultValue={data?.label} required />
    </label>
    <PaceFields prefix={prefix} label={copy.pace} pace={data?.pace} required />
    <DistanceFields prefix={prefix} distance={data?.distance} />
    <label className="grid gap-1 text-sm">{copy.minutes}
      <input name={prefix + "_minutes"} type="number" min={5} max={720} className={field} defaultValue={data?.minutes ?? undefined} />
    </label>
    <label className="grid gap-1 text-sm">{copy.pacer}
      <input name={prefix + "_lead"} maxLength={80} className={field} defaultValue={data?.lead} />
    </label>
    <label className="grid gap-1 text-sm">{copy.quota}
      <input name={prefix + "_quota"} type="number" min={1} max={100} className={field} defaultValue={data?.quota ?? undefined} />
    </label>
    {onRemove && <button type="button" className="filter-button justify-self-start" onClick={onRemove}>{copy.removeGroup}</button>}
  </fieldset>;
}

export function RunningPlanFields({ program: defaultProgram, initial, initialFormat, invalid }: {
  program: RunProgram; initial?: RunningPlan; initialFormat?: RunFormat; invalid?: boolean;
}) {
  const [program, setProgram] = useState<RunProgram>(initial?.program ?? defaultProgram);
  const workout = isRunningWorkout(program);
  const [goal, setGoal] = useState<RunningPlan["goal"]["kind"]>(initial?.goal.kind ?? "duration");
  const [groups, setGroups] = useState<GroupDraft[]>(() => initial?.goal.kind === "groups"
    ? initial.goal.groups.map(item => ({ id: item.id, initial: item })) : []);
  const [elevation, setElevation] = useState(initial?.elevation?.meters.toString() ?? "");
  return <div className="grid gap-4">
    <fieldset className="grid gap-3 rounded-lg border border-slate-200 p-3">
      <legend className="px-1 text-sm font-semibold">{copy.heading}</legend>
      {workout ? <label className="grid gap-1 text-sm font-semibold">{copy.program}
        <select name="running_program" className={field} value={program} onChange={event => setProgram(event.target.value === "tempo" ? "tempo" : "interval")}>
          <option value="interval">{copy.programs.interval}</option><option value="tempo">{copy.programs.tempo}</option>
        </select>
      </label> : <input type="hidden" name="running_program" value={program} />}
      {program === "trail" ? <input type="hidden" name="running_format" value="trail" />
        : <label className="grid gap-1 text-sm font-semibold">{copy.format}
          <select name="running_format" className={field} defaultValue={initialFormat ?? "road"}>
            {runFormats.map(value => <option key={value} value={value}>{copy.formats[value]}</option>)}
          </select>
        </label>}
      <label className="grid gap-1 text-sm font-semibold">{copy.goal}
        <select name="running_goal" className={field} value={goal} aria-invalid={invalid} onChange={event => {
          const value = event.target.value;
          if (value === "distance" || value === "duration") setGoal(value);
          if (value === "groups" && !workout) {
            if (!groups.length) setGroups([newGroup(), newGroup()]);
            setGoal(value);
          }
        }}>
          <option value="duration">{copy.goals.duration}</option>
          <option value="distance">{copy.goals.distance}</option>
          {!workout && <option value="groups">{copy.goals.groups}</option>}
        </select>
      </label>
      <fieldset disabled={goal !== "distance"} className={goal === "distance" ? "grid min-w-0 gap-2" : "hidden"}>
        <DistanceFields prefix="running_distance" required distance={initial?.goal.kind === "distance" ? initial.goal.distance : undefined} />
        <label className="grid gap-1 text-sm">{copy.optionalMinutes}
          <input name="running_expected_minutes" className={field} type="number" min={5} max={720}
            defaultValue={initial?.goal.kind === "distance" ? initial.goal.expectedMinutes ?? undefined : undefined} />
        </label>
      </fieldset>
      <fieldset disabled={goal !== "duration"} className={goal === "duration" ? "grid min-w-0" : "hidden"}>
        <label className="grid gap-1 text-sm font-semibold">{copy.minutes}
          <input name="running_minutes" className={field} type="number" min={5} max={720}
            defaultValue={initial?.goal.kind === "duration" ? initial.goal.minutes : 45} required />
        </label>
      </fieldset>
      {groups.length > 0 && <fieldset disabled={goal !== "groups"} className={goal === "groups" ? "grid min-w-0 gap-3" : "hidden"}>
        <p className="text-sm text-slate-600">{copy.groupHelp}</p>
        {groups.map((group, index) => <GroupFields key={group.id} group={group} index={index}
          onRemove={groups.length > 2 ? () => setGroups(existing => existing.filter(item => item.id !== group.id)) : undefined} />)}
        {groups.length < 6 && <button type="button" className="filter-button justify-self-start" onClick={() => setGroups(existing => [...existing, newGroup()])}>{copy.addGroup}</button>}
      </fieldset>}
      {workout ? <div className="grid gap-3">
        <label className="grid gap-1 text-sm font-semibold">{copy.workout}
          <textarea name="running_workout" rows={3} className={field} minLength={5} maxLength={350} defaultValue={initial?.workout?.summary}
            placeholder={copy.workoutHelp} required />
        </label>
        <details>
          <summary className="min-h-11 cursor-pointer py-2 text-sm font-semibold">{copy.pace}</summary>
          <div className="grid gap-3">
            <PaceFields prefix="running_fast" label={copy.fastPace} pace={initial?.workout?.fastPace} />
            <PaceFields prefix="running_recovery" label={copy.recoveryPace} pace={initial?.workout?.recoveryPace} />
          </div>
        </details>
      </div> : <fieldset disabled={goal === "groups"} className={goal === "groups" ? "hidden" : "min-w-0"}>
        <details open={invalid || undefined}>
          <summary className="min-h-11 cursor-pointer py-2 text-sm font-semibold">{copy.pace}</summary>
          <PaceFields prefix="running_steady" label={copy.pace} pace={initial?.pace} />
        </details>
      </fieldset>}
      <label className="flex min-h-11 items-center gap-2 text-sm"><input type="checkbox" name="running_welcome" defaultChecked={initial?.welcome ?? program === "easy"} />{copy.welcome}</label>
      {program === "easy" && <label className="flex min-h-11 items-center gap-2 text-sm">
        <input type="checkbox" name="running_walk" defaultChecked={initial?.runWalk ?? true} />{copy.runWalk}
      </label>}
    </fieldset>
    <OutdoorRouteFields initial={initial?.route} invalid={invalid} />
    <details className="rounded-lg border border-slate-200 p-3" open={program === "trail" || invalid || undefined}>
      <summary className="min-h-11 cursor-pointer py-2 text-sm font-semibold">{routeCopy.logistics}</summary>
      <div className="grid gap-3">
        <label className="grid gap-1 text-sm font-semibold">{copy.surface}
          <select name="running_surface" className={field} defaultValue={initial?.surface ?? (program === "trail" ? "trail" : "unknown")}>
            {runSurfaces.map(value => <option key={value} value={value}>{copy.surfaces[value]}</option>)}
          </select>
        </label>
        <label className="grid gap-1 text-sm font-semibold">{copy.elevation}
          <input name="running_elevation" type="number" min={0} max={18000} className={field} value={elevation}
            onChange={event => setElevation(event.target.value)} />
        </label>
        {elevation !== "" && <label className="grid gap-1 text-sm font-semibold">{copy.elevationSource}
          <input name="running_elevation_source" className={field} minLength={3} maxLength={160} defaultValue={initial?.elevation?.source} required />
        </label>}
        <label className="grid gap-1 text-sm font-semibold">{routeCopy.water}
          <input name="running_water" className={field} maxLength={180} defaultValue={initial?.water} />
        </label>
        <label className="grid gap-1 text-sm font-semibold">{routeCopy.parking}
          <input name="running_parking" className={field} maxLength={160} defaultValue={initial?.parking} />
        </label>
        <label className="grid gap-1 text-sm font-semibold">{routeCopy.gear}
          <input name="running_gear" className={field} maxLength={180} defaultValue={initial?.gear} />
        </label>
      </div>
    </details>
    {invalid && <p role="alert" className="text-sm text-rose-800">{copy.invalid}</p>}
  </div>;
}
