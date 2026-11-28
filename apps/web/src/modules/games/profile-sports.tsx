"use client";

import { useState } from "react";
import { sessionVi } from "@/i18n/session-vi";
import { vi } from "@/i18n/vi";
import { coreVi } from "@/i18n/core-vi";
import { playersVi } from "@/i18n/players-vi";
import type { Sport } from "./contracts";
import { SkillGuide } from "./skill-guide";
import {ProfileDomainCollection} from "./sport-domain-editor";
import {domainCopy,type SportAssessment} from "./sport-domain";
import {ProfileField,ProfileSelect} from "@/modules/players/profile-field";

const field = "min-h-11 rounded-lg border border-slate-300 bg-white p-2";

export function ProfileSports({ sports, selected, levels, preferences, hasDetails,aa=false,domains={} }: {
  sports: Sport[];
  selected: string[];
  levels: Record<string, string>;
  preferences: Record<string, string>;
  hasDetails: boolean;
  aa?:boolean;domains?:Record<string,SportAssessment[]>;
}) {
  const [chosen, setChosen] = useState(selected);

  return <fieldset className="grid gap-2">
    <legend className="mb-2 text-sm font-semibold">{playersVi.sports}</legend>
    {sports.map(sport => {
      const checked = chosen.includes(sport.id);
      return <div key={sport.id} className="rounded-lg border border-slate-200 p-3">
        <label className="flex min-h-11 items-center gap-2 text-sm">
          <input type="checkbox" name="sports" value={sport.id} checked={checked}
            disabled={!checked && chosen.length >= 5}
            onChange={event => setChosen(event.target.checked ? [...chosen, sport.id] : chosen.filter(id => id !== sport.id))} />
          {sport.name.vi}
        </label>
        {checked&&aa&&<div className="mt-3 grid gap-3"><p className="text-xs text-slate-600">{domainCopy.legacyKeep}{levels[sport.id]?` · ${(vi.levels as Record<string,string>)[levels[sport.id]]??levels[sport.id]}`:""}</p><input type="hidden" name={"level-"+sport.id} value={levels[sport.id]??""}/><input type="hidden" name={"preference-"+sport.id} value={preferences[sport.id]??""}/><ProfileField name={`sport_domains.${sport.id}`}><ProfileDomainCollection sportId={sport.id} initial={domains[sport.id]}/></ProfileField></div>}
        {hasDetails && checked&&!aa && <div className="mt-2 grid gap-2">
          <ProfileField name={`sport_levels.${sport.id}`}><label className="grid gap-1 text-sm">{coreVi.level}
            <ProfileSelect errorField={`sport_levels.${sport.id}`} name={"level-" + sport.id} defaultValue={levels[sport.id] ?? ""} className={field}>
              <option value="">{coreVi.unspecified}</option>
              {(sport.skillLevels ?? []).map(level =>
                <option key={level} value={level}>{(vi.levels as Record<string, string>)[level] ?? level}</option>)}
            </ProfileSelect>
          </label></ProfileField>
          <details>
            <summary className="cursor-pointer text-xs">{coreVi.level}</summary>
            <SkillGuide sportId={sport.id} />
          </details>
          {sport.profileField && <ProfileField name={`sport_preferences.${sport.id}`}><label className="grid gap-1 text-sm">
            {playersVi.profilePreference}
            <ProfileSelect errorField={`sport_preferences.${sport.id}`} name={"preference-" + sport.id} defaultValue={preferences[sport.id] ?? ""} className={field}>
              <option value="">{coreVi.unspecified}</option>
              {sport.profileField.options.map(option => <option key={option.id} value={option.id}>{option.label.vi}</option>)}
            </ProfileSelect>
            <span className="text-xs text-slate-600">{playersVi.profilePreferenceHelp}</span>
          </label></ProfileField>}
        </div>}
      </div>;
    })}
  </fieldset>;
}
