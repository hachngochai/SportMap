"use client";

import { useState } from "react";
import { tennisV5Vi as copy } from "@/i18n/tennis-v5-vi";
import { CourtFields } from "../court-fields";
import { tennisBallProviders, tennisDeuceRules, tennisFeeParts, tennisFinalSet, tennisLights, tennisPrograms, tennisShelters, type TennisPlan } from "./plan";

const field = "min-h-11 w-full min-w-0 rounded-lg border border-slate-300 bg-white px-3 py-2";
type Program = (typeof tennisPrograms)[number];

function Choice<const T extends string>({ name, label, options, labels, initial }: {
  name: string; label: string; options: readonly T[]; labels: Record<T, string>; initial: T;
}) {
  return <label className="grid min-w-0 gap-1 text-sm font-semibold">{label}
    <select name={name} className={field} defaultValue={initial}>
      {options.map(option => <option key={option} value={option}>{labels[option]}</option>)}
    </select>
  </label>;
}

export function TennisPlanFields({ format, preset, initial, onCourtsChange, invalid }: {
  format: string; preset?: string; initial?: TennisPlan; onCourtsChange: (count: number) => void; invalid?: boolean;
}) {
  const [program, setProgram] = useState<Program>(initial?.program ?? (preset === "rally" ? "rally" : "match"));
  const [sets, setSets] = useState(String(initial?.scoring?.maxSets ?? 1));
  const [localRating, setLocalRating] = useState(!!initial?.clubDescription);
  const fourth = preset === "fill-fourth";
  return <fieldset className="grid gap-3 rounded-lg border border-slate-300 p-3">
    <legend className="px-1 text-sm font-semibold">{copy.setup}</legend>
    {fourth && <p className="text-sm">{copy.fourHelp}</p>}
    <CourtFields sport="tennis" initial={initial?.courts ?? [""]} format={format} onCount={onCourtsChange} invalid={invalid} maximum={fourth ? 1 : 16} />
    <label className="grid gap-1 text-sm font-semibold">{copy.program}
      <select name="tennis_program" className={field} value={program} onChange={event => {
        const chosen = tennisPrograms.find(value => value === event.target.value);
        if (chosen) setProgram(chosen);
      }}>
        {tennisPrograms.map(value => <option key={value} value={value}>{copy.programs[value]}</option>)}
      </select>
    </label>
    {format !== "singles" && <Choice name="tennis_mode" label={copy.doubles} options={["fixed","rotation"]}
      labels={copy.modes} initial={initial ? initial.mode === "fixed" ? "fixed" : "rotation" : preset === "fixed-pair" ? "fixed" : "rotation"} />}
    <Choice name="tennis_shelter" label={copy.shelter} options={tennisShelters} labels={copy.shelters} initial={initial?.shelter ?? "unknown"} />
    {program === "match" && <details className="rounded-lg bg-slate-50 px-3 pb-2">
      <summary className="min-h-11 cursor-pointer py-2 text-sm font-semibold">{copy.scoring}</summary>
      <div className="grid gap-3">
        <label className="grid gap-1 text-sm font-semibold">{copy.sets}
          <select name="tennis_sets" value={sets} onChange={event => setSets(event.target.value)} className={field}>
            {[1,3,5].map(count => <option key={count} value={count}>{count}</option>)}
          </select>
        </label>
        <Choice name="tennis_deuce" label={copy.deuce} options={tennisDeuceRules} labels={copy.deuceRules} initial={initial?.scoring?.deuce ?? "advantage"} />
        <Choice name="tennis_six_all" label={copy.atSixAll} options={["tiebreak", "continue"]} labels={copy.sixAll} initial={initial?.scoring?.atSixAll ?? "tiebreak"} />
        {sets === "1" ? <input type="hidden" name="tennis_final" value="set" />
          : <Choice name="tennis_final" label={copy.final} options={tennisFinalSet} labels={copy.finals} initial={initial?.scoring?.finalSet ?? "set"} />}
      </div>
    </details>}
    <details>
      <summary className="min-h-11 cursor-pointer py-2 text-sm font-semibold">{copy.conditions}</summary>
      <div className="grid gap-3">
        <Choice name="tennis_lights" label={copy.lights} options={tennisLights} labels={copy.lightOptions} initial={initial?.lights ?? "unknown"} />
        <Choice name="tennis_balls" label={copy.balls} options={tennisBallProviders} labels={copy.ballOptions} initial={initial?.balls ?? "unspecified"} />
        <fieldset className="mt-2">
          <legend className="text-sm font-semibold">{copy.feeParts}</legend>
          {tennisFeeParts.map(part => <label key={part} className="flex min-h-11 items-center gap-2 text-sm">
            <input name="tennis_fee_part" type="checkbox" value={part} defaultChecked={initial?.feeParts.includes(part)} />{copy.fees[part]}
          </label>)}
        </fieldset>
      </div>
    </details>
    <label className="flex min-h-11 items-center gap-2 text-sm">
      <input type="checkbox" name="tennis_club_rating" checked={localRating} onChange={event => setLocalRating(event.target.checked)} />
      {copy.clubRating}
    </label>
    {localRating && <div className="grid gap-2">
      <label className="grid gap-1 text-sm">{copy.clubSource}<input name="tennis_club_name" className={field} minLength={2} maxLength={50} defaultValue={initial?.clubDescription?.source} required /></label>
      <label className="grid gap-1 text-sm">{copy.clubVersion}<input name="tennis_club_version" className={field} maxLength={24} defaultValue={initial?.clubDescription?.version} required /></label>
      <label className="grid gap-1 text-sm">{copy.clubLabel}<input name="tennis_club_label" className={field} minLength={2} maxLength={80} defaultValue={initial?.clubDescription?.label} required /></label>
    </div>}
    {invalid && <p id="tennis-plan-error" role="alert" className="text-sm text-rose-800">{copy.invalid}</p>}
  </fieldset>;
}
