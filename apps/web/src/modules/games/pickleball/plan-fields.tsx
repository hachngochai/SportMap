"use client";

import { useEffect, useState } from "react";
import { pickleballV5Vi as copy } from "@/i18n/pickleball-v5-vi";
import { CourtFields } from "../court-fields";
import { defaultPickleballPlan, pickleballCover, pickleballDoublesRatings, pickleballEquipment, pickleballProgram, pickleballScoring, type PickleballPlan } from "./plan";

const field = "min-h-11 w-full min-w-0 rounded-lg border border-slate-300 bg-white px-3 py-2";

function SelectField<const T extends string>({ name,label, choices, labels, initial }: {
  name:string; label:string; choices:readonly T[]; labels:Record<T,string>; initial:T;
}) {
  return <label className="grid min-w-0 gap-1 text-sm font-semibold">{label}
    <select className={field} name={name} defaultValue={initial}>
      {choices.map(choice=><option value={choice} key={choice}>{labels[choice]}</option>)}
    </select>
  </label>;
}

export function PickleballPlanFields({ format, preset, initial, onCourtsChange, onGuestPolicy, invalid }: {
  format:string; preset?:string; initial?:PickleballPlan; onCourtsChange:(value:number)=>void; onGuestPolicy:(allows:boolean)=>void; invalid?:boolean;
}) {
  const single = format === "singles";
  const base = initial ?? defaultPickleballPlan(format);
  const program = initial?.program ?? (preset === "drills" ? "dink" : preset === "fixed-pair" ? "match" : base.program);
  const fixed = initial ? initial.mode === "fixed" : preset === "fixed-pair";
  const [mode, setMode] = useState(fixed ? "fixed" : "rotation");
  const [requiresPairRating,setRequiresPairRating] = useState(!!initial?.teamRule);
  const [acceptsNr,setAcceptsNr] = useState(base.acceptsNr);
  const hasRule = !single && mode === "fixed" && requiresPairRating;
  useEffect(() => onGuestPolicy(acceptsNr && !hasRule), [acceptsNr, hasRule, onGuestPolicy]);
  return <fieldset className="grid gap-3 rounded-lg border border-slate-300 p-3">
    <legend className="px-1 text-sm font-semibold">{copy.setup}</legend>
    <CourtFields sport="pickleball" initial={base.courts} format={format} onCount={onCourtsChange} invalid={invalid} />
    <div className="grid grid-cols-2 gap-2">
      <SelectField name="pickleball_cover" label={copy.cover} choices={pickleballCover} labels={copy.covers} initial={base.cover} />
      <SelectField name="pickleball_program" label={copy.program} choices={pickleballProgram} labels={copy.programs} initial={program} />
    </div>
    {!single && <>
      <label className="grid gap-1 text-sm font-semibold">{copy.mode}
        <select name="pickleball_mode" className={field} value={mode} onChange={event=>setMode(event.target.value)}>
          <option value="rotation">{copy.modes.rotation}</option><option value="fixed">{copy.modes.fixed}</option>
        </select>
      </label>
      <SelectField name="pickleball_rating_type" label={copy.ratingType} choices={pickleballDoublesRatings} labels={copy.ratingTypes} initial={base.ratingType === "mixed-doubles" ? "mixed-doubles" : "gender-doubles"} />
    </>}
    <label className="flex min-h-11 items-center gap-2 text-sm">
      <input type="checkbox" name="pickleball_nr" checked={acceptsNr} onChange={event => setAcceptsNr(event.target.checked)} />{copy.nr}
    </label>
    <label className="flex min-h-11 items-center gap-2 text-sm">
      <input type="checkbox" name="pickleball_partial" defaultChecked={base.partial} />{copy.partial}
    </label>
    {!single && mode === "fixed" && <div className="grid gap-2">
      <label className="flex min-h-11 items-center gap-2 text-sm font-semibold">
        <input type="checkbox" name="pickleball_team_rule" checked={requiresPairRating} onChange={event=>setRequiresPairRating(event.target.checked)} />
        {copy.teamRule}
      </label>
      {requiresPairRating && <>
        <p className="text-xs text-slate-600">{copy.teamRuleHint}</p>
        <div className="grid grid-cols-2 gap-2">
          <label className="grid min-w-0 gap-1 text-sm">{copy.minimum}
            <input name="pickleball_individual_min" required inputMode="decimal" maxLength={6} className={field} defaultValue={(initial?.teamRule?.minimum ?? 2000) / 1000} />
          </label>
          <label className="grid min-w-0 gap-1 text-sm">{copy.maximum}
            <input name="pickleball_individual_max" required inputMode="decimal" maxLength={6} className={field} defaultValue={(initial?.teamRule?.maximum ?? 8000) / 1000} />
          </label>
          <SelectField name="pickleball_team_measure" label={copy.teamMeasure} choices={["sum","average"]} labels={copy.measureOptions} initial={initial?.teamRule?.teamMeasure ?? "average"} />
          <label className="grid min-w-0 gap-1 text-sm">{copy.teamMaximum}
            <input name="pickleball_team_max" required inputMode="decimal" maxLength={6} className={field} defaultValue={initial?.teamRule ? initial.teamRule.teamMaximum / 1000 : undefined} />
          </label>
        </div>
      </>}
    </div>}
    <details>
      <summary className="min-h-11 cursor-pointer py-2 text-sm font-semibold">{copy.equipment} · {copy.scoring}</summary>
      <div className="grid gap-2">
        <SelectField name="pickleball_equipment" label={copy.equipment} choices={pickleballEquipment} labels={copy.equipmentOptions} initial={base.equipment} />
        <SelectField name="pickleball_scoring" label={copy.scoring} choices={pickleballScoring} labels={copy.scores} initial={base.scoring} />
        <SelectField name="pickleball_change_ends" label={copy.changeEnds} choices={["host-rule","after-game","mid-game"]} labels={copy.endRules} initial={base.changeEnds} />
      </div>
    </details>
    {(!acceptsNr || hasRule) && <p className="text-xs text-slate-600">{copy.ratedGuests}</p>}
    {invalid && <p id="pickleball-plan-error" role="alert" className="text-sm text-rose-800">{copy.invalid}</p>}
  </fieldset>;
}
