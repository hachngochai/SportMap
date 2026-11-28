"use client";

import { useState } from "react";
import { swimmingV5Vi as copy } from "@/i18n/swimming-v5-vi";
import { outdoorField as field } from "../outdoor-route-fields";
import { formatPace } from "../sport-domain";
import { poolAccessKinds, poolEnvironments, poolStrokes, poolTickets,
  type PoolProgram, type PoolStroke, type SwimLaneGroup, type SwimmingPoolPlan } from "./plan";

function PaceFields({ prefix, initial }: { prefix: string; initial?: SwimmingPoolPlan["pace"] }) {
  return <fieldset className="grid min-w-0 grid-cols-2 gap-2">
    <legend className="mb-1 text-sm font-semibold">{copy.pace}</legend>
    {(["fast", "slow"] as const).map(speed => <label className="grid min-w-0 gap-1 text-sm" key={speed}>
      {copy[speed]}
      <input name={prefix + "_" + speed} className={field} pattern="[0-9]{1,2}:[0-5][0-9]"
        defaultValue={initial ? formatPace(initial[speed]) : undefined} placeholder={speed === "fast" ? "1:45" : "2:15"} />
    </label>)}
  </fieldset>;
}

type GroupDraft = { id: string; initial?: SwimLaneGroup };

function LaneGroups({ initial, initialGroupId }: { initial?: SwimLaneGroup[]; initialGroupId: string }) {
  const [groups, setGroups] = useState<GroupDraft[]>(() =>
    initial?.length ? initial.map(group => ({ id: group.id, initial: group })) : [{ id: initialGroupId }]);
  return <fieldset className="grid min-w-0 gap-3">
    {groups.map(({ id, initial }, index) => {
      const prefix = "pool_" + id;
      return <fieldset className="grid min-w-0 gap-2 rounded-lg border border-slate-200 bg-slate-50 p-3" key={id}>
        <legend className="px-1 text-sm font-semibold">{copy.laneGroup(index + 1)}</legend>
        <input type="hidden" name="pool_group" value={id} />
        <label className="grid gap-1 text-sm font-semibold">{copy.laneGroupLabel}
          <input className={field} name={prefix + "_label"} required minLength={2} maxLength={48} defaultValue={initial?.label} />
        </label>
        <PaceFields prefix={prefix} initial={initial?.pace} />
        <label className="grid gap-1 text-sm">{copy.groupQuota}
          <input className={field} name={prefix + "_quota"} type="number" min={1} max={40} defaultValue={initial?.quota ?? undefined} />
        </label>
        {index > 0 && <button type="button" className="filter-button justify-self-start"
          onClick={() => setGroups(current => current.filter(item => item.id !== id))}>{copy.removeGroup}</button>}
      </fieldset>;
    })}
    {groups.length < 8 && <button type="button" className="filter-button justify-self-start"
      onClick={() => setGroups(current => [...current, { id: crypto.randomUUID() }])}>{copy.addGroup}</button>}
  </fieldset>;
}

function PoolConditions({ initial, invalid }: { initial?: SwimmingPoolPlan; invalid?: boolean }) {
  const [length, setLength] = useState(() => {
    if (initial?.length == null) return "unknown";
    return initial.length === 25 || initial.length === 50 ? String(initial.length) : "other";
  });
  const [access, setAccess] = useState<string>(initial?.access.kind ?? "unknown");
  return <fieldset className="grid min-w-0 gap-3 rounded-lg border border-slate-200 p-3">
    <legend className="px-1 text-sm font-semibold">{copy.conditions}</legend>
    <label className="grid min-w-0 gap-1 text-sm font-semibold">{copy.length}
      <select name="pool_length_kind" className={field} value={length} onChange={event => setLength(event.target.value)} aria-invalid={invalid}>
        <option value="unknown">{copy.unknownLength}</option>
        <option value="25">25 m</option><option value="50">50 m</option>
        <option value="other">{copy.otherLength}</option>
      </select>
    </label>
    <fieldset disabled={length !== "other"} className={length === "other" ? "grid" : "hidden"}>
      <label className="grid gap-1 text-sm">{copy.otherLength} (m)
        <input type="number" min={8} max={150} required name="pool_length" className={field} defaultValue={initial?.length ?? undefined} />
      </label>
    </fieldset>
    <label className="grid gap-1 text-sm font-semibold">{copy.environment}
      <select name="pool_environment" className={field} defaultValue={initial?.environment ?? "unknown"}>
        {poolEnvironments.map(value => <option key={value} value={value}>{copy.environments[value]}</option>)}
      </select>
    </label>
    <label className="grid gap-1 text-sm">{copy.hours}
      <input name="pool_hours" className={field} maxLength={160} defaultValue={initial?.poolHours} />
    </label>
    <label className="grid gap-1 text-sm font-semibold">{copy.access}
      <select name="pool_access" className={field} value={access} onChange={event => setAccess(event.target.value)}>
        {poolAccessKinds.map(value => <option key={value} value={value}>{copy.accesses[value]}</option>)}
      </select>
    </label>
    <fieldset disabled={access !== "host-reserved"} className={access === "host-reserved" ? "grid gap-2" : "hidden"}>
      <label className="grid gap-1 text-sm">{copy.reservedLanes}
        <input name="pool_reserved_lanes" className={field} maxLength={400} defaultValue={initial?.access.kind === "host-reserved"
          ? initial.access.lanes.join(", ") : undefined} required />
      </label>
      <label className="flex min-h-11 items-center gap-2 text-sm">
        <input name="pool_reservation_confirmed" type="checkbox" required defaultChecked={initial?.access.kind === "host-reserved"} />{copy.reserveConfirm}
      </label>
      <p className="text-sm text-slate-600">{copy.reserveHelp}</p>
    </fieldset>
  </fieldset>;
}

function PoolTicketFields({ initial }: { initial?: SwimmingPoolPlan }) {
  const [fee, setFee] = useState<string>(initial?.monthlyFee?.kind ?? "unknown");
  return <fieldset className="grid min-w-0 gap-2 rounded-lg border border-slate-200 p-3">
    <legend className="px-1 text-sm font-semibold">{copy.ticket}</legend>
    <label className="grid gap-1 text-sm font-semibold">{copy.ticket}
      <select name="pool_ticket" className={field} defaultValue={initial?.ticket ?? "unknown"}>
        {poolTickets.map(ticket => <option key={ticket} value={ticket}>{copy.tickets[ticket]}</option>)}
      </select>
    </label>
    <label className="grid gap-1 text-sm font-semibold">{copy.passFee}
      <select name="pool_pass_fee" className={field} value={fee} onChange={event => setFee(event.target.value)}>
        {Object.entries(copy.passFees).map(([key, label]) => <option key={key} value={key}>{label}</option>)}
      </select>
    </label>
    <fieldset disabled={fee !== "amount"} className={fee === "amount" ? "grid" : "hidden"}>
      <label className="grid gap-1 text-sm">{copy.passAmount}
        <input name="pool_pass_amount" className={field} type="number" min={1} max={5000000} required
          defaultValue={initial?.monthlyFee?.kind === "amount" ? initial.monthlyFee.minor : undefined} />
      </label>
    </fieldset>
  </fieldset>;
}

export function SwimmingPoolFields({ program, initial, initialGroupId, format, invalid }: {
  program: PoolProgram; initial?: SwimmingPoolPlan; initialGroupId: string; format?: PoolStroke; invalid?: boolean;
}) {
  const [target, setTarget] = useState<string>(initial?.target.kind ?? "duration");
  return <div className="grid gap-4">
    <input type="hidden" value={program} name="pool_program" />
    <PoolConditions initial={initial} invalid={invalid} />
    <fieldset className="grid min-w-0 gap-3 rounded-lg border border-slate-200 p-3">
      <legend className="px-1 text-sm font-semibold">{copy.heading}</legend>
      <label className="grid gap-1 text-sm font-semibold">{copy.stroke}
        <select name="pool_format" className={field} defaultValue={format ?? "freestyle"}>
          {poolStrokes.map(value => <option key={value} value={value}>{copy.strokes[value]}</option>)}
        </select>
      </label>
      <label className="grid gap-1 text-sm font-semibold">{copy.goal}
        <select name="pool_target" className={field} value={target} onChange={event => setTarget(event.target.value)}>
          <option value="duration">{copy.goals.duration}</option><option value="distance">{copy.goals.distance}</option>
        </select>
      </label>
      <fieldset disabled={target !== "duration"} className={target === "duration" ? "grid" : "hidden"}>
        <label className="grid gap-1 text-sm">{copy.minutes}
          <input name="pool_minutes" type="number" min={10} max={300} required className={field}
            defaultValue={initial?.target.kind === "duration" ? initial.target.minutes : 45} />
        </label>
      </fieldset>
      <fieldset disabled={target !== "distance"} className={target === "distance" ? "grid" : "hidden"}>
        <label className="grid gap-1 text-sm">{copy.meters}
          <input name="pool_meters" type="number" min={25} max={50000} required className={field}
            defaultValue={initial?.target.kind === "distance" ? initial.target.meters : undefined} />
        </label>
      </fieldset>
      {program === "lane" ? <LaneGroups initial={initial?.groups} initialGroupId={initialGroupId} /> : <PaceFields prefix="pool_pace" initial={initial?.pace} />}
      <label className="grid gap-1 text-sm">{copy.minimum}
        <input name="pool_minimum" type="number" min={25} max={50000} className={field} defaultValue={initial?.minimumContinuousMeters ?? undefined} />
        <span className="text-xs text-slate-600">{copy.minimumExplain}</span>
      </label>
      <label className="grid gap-1 text-sm">{copy.sets}
        <textarea name="pool_sets" rows={2} maxLength={350} minLength={program === "buddy" ? undefined : 4} required={program !== "buddy"}
          className={field} defaultValue={initial?.sets} placeholder={copy.setsHelp} />
      </label>
      <label className="grid gap-1 text-sm">{copy.rest}
        <input name="pool_rest" maxLength={160} className={field} defaultValue={initial?.rest} />
      </label>
    </fieldset>
    <PoolTicketFields initial={initial} />
    {invalid && <p role="alert" className="text-sm text-rose-800">{copy.invalid}</p>}
  </div>;
}
