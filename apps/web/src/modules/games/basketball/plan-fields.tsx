"use client";

import { useState } from "react";
import { basketballV5Vi as copy } from "@/i18n/basketball-v5-vi";
import { CourtFields } from "../court-fields";
import {
  basketballAccess, basketballBallProviders, basketballBallSizes, basketballCourts, basketballEnvironment,
  basketballIntensity, basketballLights, basketballRoles, basketballRotation, type BasketballPlan,
} from "./plan";

const field = "min-h-11 w-full min-w-0 rounded-lg border border-slate-300 bg-white px-3 py-2";
function Choice<const T extends string>({ name, label, options, labels, initial }: {
  name: string; label: string; options: readonly T[]; labels: Record<T,string>; initial: T;
}) {
  return <label className="grid gap-1 text-sm font-semibold">{label}
    <select name={name} className={field} defaultValue={initial}>
      {options.map(value => <option key={value} value={value}>{labels[value]}</option>)}
    </select>
  </label>;
}

export function BasketballPlanFields({ format, program, initial, onCourtsChange, invalid }: {
  format: string; program: "pickup" | "recruit" | "skills"; initial?: BasketballPlan; onCourtsChange: (count:number) => void; invalid?: boolean;
}) {
  const [court, setCourt] = useState<"half"|"full">(initial?.court ?? "half");
  const [count, setCount] = useState(initial?.courts.length ?? 1);
  const [hoops, setHoops] = useState(initial?.hoops.toString());
  const [ending, setEnding] = useState<string>(initial?.round?.kind ?? "host");
  const skills = program === "skills";
  const kind = !skills && format === "5v5" ? "full" : court;
  const minimumHoops = count * (kind === "full" ? 2 : 1);
  return <fieldset className="grid gap-3 rounded-lg border border-slate-300 p-3">
    <legend className="px-1 text-sm font-semibold">{copy.setup}</legend>
    <input type="hidden" name="basketball_program" value={program} />
    <label className="grid gap-1 text-sm font-semibold">{copy.court}
      <select name="basketball_court_kind" className={field} value={kind} onChange={event => setCourt(event.target.value==="full"?"full":"half")}>
        {basketballCourts.filter(value=>skills||format!=="5v5"||value==="full").map(value => <option key={value} value={value}>{copy.courts[value]}</option>)}
      </select>
    </label>
    <CourtFields sport="basketball" initial={initial?.courts ?? [""]} format={format} onCount={next=>{setCount(next);onCourtsChange(next);}} invalid={invalid} showLimit={!skills}/>
    <label className="grid gap-1 text-sm font-semibold">{copy.hoops}
      <input type="number" required min={minimumHoops} max={32} name="basketball_hoops" value={hoops??String(minimumHoops)}
        onChange={event=>setHoops(event.target.value)} className={field} />
    </label>
    <Choice name="basketball_access" label={copy.access} options={basketballAccess} labels={copy.accessOptions} initial={initial?.access ?? "unknown"} />
    <div className="grid grid-cols-2 gap-2">
      <Choice name="basketball_environment" label={copy.environment} options={basketballEnvironment} labels={copy.environments} initial={initial?.environment ?? "unknown"} />
      <Choice name="basketball_intensity" label={copy.intensity} options={basketballIntensity} labels={copy.intensities} initial={initial?.intensity ?? (skills ? "light" : "steady")} />
    </div>
    <label className="flex min-h-11 items-center gap-2 text-sm">
      <input type="checkbox" name="basketball_newcomers" defaultChecked={initial?.newcomers ?? skills} />{copy.newcomers}
    </label>
    {!skills && <div className="grid gap-3 rounded-lg bg-slate-50 p-3">
      <Choice name="basketball_rotation" label={copy.rotation} options={basketballRotation} labels={copy.rotations} initial={initial?.rotation ?? "even"} />
      <label className="grid gap-1 text-sm font-semibold">{copy.ending}
        <select name="basketball_end" value={ending} onChange={event=>setEnding(event.target.value)} className={field}>
          {Object.entries(copy.endings).map(([value,label])=><option key={value} value={value}>{label}</option>)}
        </select>
      </label>
      {ending!=="host"&&<label className="grid gap-1 text-sm">{ending==="points"?copy.points:copy.minutes}
        <input key={ending} name="basketball_end_value" required type="number" min={1} max={ending==="points"?100:120} className={field}
          defaultValue={initial?.round?.kind === ending ? initial.round.value ?? undefined : undefined} />
      </label>}
    </div>}
    <details>
      <summary className="min-h-11 cursor-pointer py-2 text-sm font-semibold">{copy.equipment}</summary>
      <div className="grid gap-3">
        <Choice name="basketball_lights" label={copy.lights} options={basketballLights} labels={copy.lightOptions} initial={initial?.lights ?? "unknown"} />
        <Choice name="basketball_ball" label={copy.ballProvider} options={basketballBallProviders} labels={copy.ballProviders} initial={initial?.ballProvider ?? "unknown"} />
        <Choice name="basketball_size" label={copy.ballSize} options={basketballBallSizes} labels={copy.ballSizes} initial={initial?.ballSize ?? "any"} />
        <fieldset>
          <legend className="text-sm font-semibold">{copy.preferences}</legend>
          <p className="text-xs text-slate-600">{copy.preferenceHelp}</p>
          {basketballRoles.map(role=><label key={role} className="flex min-h-11 items-center gap-2 text-sm">
            <input type="checkbox" name="basketball_preference" value={role} defaultChecked={initial?.preferences.includes(role)} />{copy.positions[role]}
          </label>)}
        </fieldset>
      </div>
    </details>
    {invalid&&<p id="basketball-plan-error" role="alert" className="text-sm text-rose-800">{copy.invalid}</p>}
  </fieldset>;
}
