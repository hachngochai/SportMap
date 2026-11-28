"use client";
import { useActionState, useState } from "react";
import { coreVi as copy } from "@/i18n/core-vi";
import { playersVi } from "@/i18n/players-vi";
import { createIntent } from "./actions";
import { isIntentPurpose, isSwimmingInformation, type IntentPurpose } from "./destination";
import { swimmingV5Vi } from "@/i18n/swimming-v5-vi";
import { footballMatchIntensity } from "@/modules/groups/football-match";
import { teamMatchFormats, teamMatchSport, type OpponentTeam } from "@/modules/groups/team-match";
import { footballMatchVi as matchCopy } from "@/i18n/football-match-vi";

export function IntentForm({ requestId, returnTo, sports, cities, initialSport, initialCity, initialPurpose, versionedOpponents, teams }: {
  versionedOpponents?: boolean; requestId: string; returnTo: string; initialSport?:string; initialCity?:string; initialPurpose: "" | IntentPurpose; sports: { id: string; name: { vi: string } }[]; cities: { id: string; label: string }[];
  teams: OpponentTeam[];
}) {
  const [result, action, busy] = useActionState(createIntent, null);
  const [sport,setSport] = useState(initialSport || sports[0]?.id || "");
  const [city,setCity] = useState(initialCity || cities[0]?.id || "");
  const [purpose, setPurpose] = useState<IntentPurpose>(initialPurpose || "session");
  const opponent = purpose === "opponent";
  const swimmingInformation = isSwimmingInformation(purpose);
  const [time,setTime] = useState("flexible");
  const [format, setFormat] = useState("7v7");
  const [intensity, setIntensity] = useState("friendly");
  const [team, setTeam] = useState("");
  const [description,setDescription] = useState("");
  const field = "min-h-11 rounded-lg border border-slate-300 bg-white px-3 py-2";
  const sportsWithTeams = sports.filter(item => item.id === "football" || (versionedOpponents && teamMatchSport.safeParse(item.id).success));
  const formSports = opponent ? sportsWithTeams : swimmingInformation ? sports.filter(item => item.id === "swimming") : sports;
  const currentSport = formSports.some(item => item.id === sport) ? sport : formSports[0]?.id ?? "";
  const formats = teamMatchFormats(teamMatchSport.safeParse(currentSport).data ?? "football");
  const activeTeams = teams.filter(item => item.sport === currentSport);
  return (
    <form action={action} onReset={event => event.preventDefault()} className="mt-4 grid gap-3">
      <input type="hidden" name="returnTo" value={returnTo} />
      <input type="hidden" name="requestId" value={requestId} />
      <label className="grid gap-1 text-sm font-semibold">{copy.intentPurpose}
        <select name="purpose" className={field} value={purpose} onChange={event => { if (isIntentPurpose(event.target.value)) setPurpose(event.target.value); }}>
          {Object.entries(copy.intentPurposes).filter(([value]) => (value !== "opponent" || sportsWithTeams.length > 0)
            && (!isSwimmingInformation(value) || versionedOpponents)).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
        </select>
      </label>
      {purpose === "regular" && <p className="text-sm text-slate-600">{copy.regularIntentHelp}</p>}
      {opponent && <p className="text-sm text-slate-600">{copy.opponentIntentHelp}</p>}
      {swimmingInformation && <p className="text-sm text-slate-600">
        {purpose === "open-water-info" ? swimmingV5Vi.guide.waterScope : swimmingV5Vi.guide.needsInstruction}
      </p>}
      <label className="grid gap-1 text-sm font-semibold">{copy.sport}
        <select name="sport" className={field} value={currentSport} onChange={event => {
          setSport(event.target.value);
          setTeam("");
          setFormat(event.target.value === "basketball" ? "3v3" : "7v7");
        }}>
          {formSports.map(item=><option key={item.id} value={item.id}>{item.name.vi}</option>)}
        </select>
      </label>
      {opponent && versionedOpponents && <div className="grid grid-cols-2 gap-2">
        <label className="grid min-w-0 gap-1 text-sm font-semibold">{matchCopy.format}
          <select name="format" className={field + " min-w-0"} value={formats.some(item => item.id === format) ? format : formats[0]?.id}
            onChange={event => setFormat(event.target.value)}>
            {formats.map(option => <option key={option.id} value={option.id}>{option.label}</option>)}
          </select>
        </label>
        <label className="grid min-w-0 gap-1 text-sm font-semibold">{matchCopy.intensity}
          <select name="intensity" className={field + " min-w-0"} value={intensity} onChange={event => setIntensity(event.target.value)}>
            {footballMatchIntensity.options.map(value => <option key={value} value={value}>{matchCopy.intensities[value]}</option>)}
          </select>
        </label>
      </div>}
      {opponent && versionedOpponents && activeTeams.length > 0 && <label className="grid gap-1 text-sm font-semibold">
        {matchCopy.postAsTeam}
        <select name="team" className={field} value={activeTeams.some(item => item.id === team) ? team : ""}
          aria-describedby={requestId + "-team-help"} onChange={event => setTeam(event.target.value)}>
          <option value="">{matchCopy.postWithoutTeam}</option>
          {activeTeams.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}
        </select>
        <span id={requestId + "-team-help"} className="text-xs font-normal text-slate-600">{matchCopy.postTeamHelp}</span>
      </label>}
      <label className="grid gap-1 text-sm font-semibold">{opponent && versionedOpponents ? matchCopy.area : copy.city}
        <select name="city" className={field} value={city} onChange={event=>setCity(event.target.value)}>
          {cities.map(item=><option key={item.id} value={item.id}>{item.label}</option>)}
        </select>
      </label>
      <label className="grid gap-1 text-sm font-semibold">{copy.time}
        <select name="time" className={field} value={time} onChange={event=>setTime(event.target.value)}>
          {Object.entries(playersVi.times).map(([value,label])=><option key={value} value={value}>{label}</option>)}
        </select>
      </label>
      <label className="grid gap-1 text-sm font-semibold">{copy.description}
        <textarea name="description" required maxLength={500} rows={4} className={field} value={description}
          onChange={event=>setDescription(event.target.value)} placeholder={opponent ? copy.opponentIntentDescription : copy.intentDescription} />
      </label>
      <button className="primary-button justify-self-start" disabled={busy}>{copy.createIntent}</button>
      {result && <p role="alert" className="text-sm text-red-800">{copy[result]}</p>}
    </form>
  );
}
