"use client";

import { startTransition, useActionState, useId, useRef, useState, type ReactNode } from "react";
import dynamic from "next/dynamic";
import { unstable_rethrow } from "next/navigation";
import { footballMatchVi as copy } from "@/i18n/football-match-vi";
import { sessionVi } from "@/i18n/session-vi";
import type { Country } from "@/modules/map/country";
import type { VenueChoice } from "@/modules/games/venue-picker";
import { BasketballTeamMatchFields } from "@/modules/games/basketball/team-match-fields";
import { sportDomain } from "@/modules/games/sport-domain";
import { footballMatchIntensity } from "./football-match";
import { teamMatchFormats, type OpponentTarget, type TeamMatchSport, type TeamMatchTerms } from "./team-match";
import { writeTeamMatch, type MatchWriteError } from "./team-match-actions";

const VenuePicker = dynamic(() => import("@/modules/games/venue-picker").then(module => module.VenuePicker));
const field = "min-h-11 w-full min-w-0 rounded-lg border border-slate-300 bg-white px-3 py-2 font-normal";

export function MatchActionForm({ children, requestId, sport, submit }: {
  children: ReactNode; requestId: string; sport: TeamMatchSport; submit: string;
}) {
  const [status, action, pending] = useActionState(async (prior: MatchWriteError | null, form: FormData) => {
    try {
      return await writeTeamMatch(prior, form);
    } catch (error) {
      unstable_rethrow(error);
      return "error" as const;
    }
  }, null);
  return <form className="grid gap-3" onSubmit={event => {
    event.preventDefault();
    if (pending) return;
    const data = new FormData(event.currentTarget);
    startTransition(() => action(data));
  }}>
    <input type="hidden" name="request" value={requestId} />
    <input type="hidden" name="sport" value={sport} />
    {children}
    {status && <p role={status === "unchanged" ? "status" : "alert"} className="text-sm">{copy.errors[status]}</p>}
    <button type="submit" className="primary-button justify-self-start" disabled={pending || status === "stale"}>
      {pending ? copy.pending : submit}
    </button>
  </form>;
}

type InitialMatch = { id: string; revision: number; terms: TeamMatchTerms; startsAt: string };
export function TeamMatchForm({ sport, teamId, initial, opponent, zone, requestId, country, initialVenue }: {
  sport: TeamMatchSport;
  teamId?: string; initial?: InitialMatch; opponent?: OpponentTarget; zone: string; requestId: string; country: Country; initialVenue?: VenueChoice;
}) {
  const [venue, setVenue] = useState<VenueChoice | null>(initialVenue ?? null);
  const [picker, setPicker] = useState(false);
  const [fee, setFee] = useState(initial?.terms.fee.cost ?? "unknown");
  const [format, setFormat] = useState<string>(initial?.terms.formatId ?? opponent?.formatId ?? (sport === "basketball" ? "3v3" : "7v7"));
  const opener = useRef<HTMLButtonElement>(null);
  const id = useId();
  return <MatchActionForm requestId={requestId} sport={sport} submit={initial ? copy.saveChanges : copy.send}>
    <input type="hidden" name="operation" value={initial ? "revise" : opponent ? "propose_from_post" : "propose"} />
    <p className="text-sm text-slate-600">{initial ? copy.changeHint : copy.formHint}</p>
    {initial ? <>
      <input type="hidden" name="invite" value={initial.id} />
      <input type="hidden" name="revision" value={initial.revision} />
    </> : <>
      <input type="hidden" name="team" value={teamId} />
      {opponent ? <>
        <input type="hidden" name="intent" value={opponent.id} />
        <p className="text-sm">{copy.opposingTeam} · <strong>{opponent.name}</strong></p>
      </> : <label className="grid gap-1 text-sm font-semibold">{copy.otherTeamCode}
        <input name="code" autoComplete="off" autoCapitalize="off" spellCheck={false} required maxLength={36} className={field} />
      </label>}
    </>}
    <div className="grid grid-cols-2 gap-2">
      <div className="grid min-w-0 gap-1 text-sm font-semibold">
        <label htmlFor={id + "-format"}>{copy.format}</label>
        <select id={id + "-format"} name="format" value={format} onChange={event => setFormat(event.target.value)} className={field}>
          {teamMatchFormats(sport).map(entry => <option key={entry.id} value={entry.id}>{entry.label}</option>)}
        </select>
      </div>
      <div className="grid min-w-0 gap-1 text-sm font-semibold">
        <label htmlFor={id + "-intensity"}>{copy.intensity}</label>
        <select id={id + "-intensity"} name="intensity" defaultValue={initial?.terms.intensity ?? opponent?.intensity ?? "friendly"} className={field}>
          {footballMatchIntensity.options.map(intensity => <option key={intensity} value={intensity}>{copy.intensities[intensity]}</option>)}
        </select>
      </div>
    </div>
    {sport === "basketball" && <BasketballTeamMatchFields format={format}
      initial={initial && "basketball" in initial.terms ? initial.terms.basketball : undefined} />}
    <label className="grid gap-1 text-sm font-semibold">{copy.kickoff} ({zone})
      <input type="datetime-local" name="start" className={field} defaultValue={initial?.startsAt} required />
    </label>
    <label className="grid gap-1 text-sm font-semibold">{copy.duration}
      <input type="number" name="duration" className={field} defaultValue={initial?.terms.duration ?? 60} required min={15} max={720} />
    </label>
    <fieldset className="grid gap-2 rounded-lg border border-slate-200 p-3">
      <legend className="px-1 text-sm font-semibold">{copy.venue}</legend>
      <input name="venue" type="hidden" value={venue?.id ?? ""} />
      <p className="text-sm">{venue ? [venue.name, venue.city, venue.area].filter(Boolean).join(" · ") : copy.noVenue}</p>
      <div className="flex flex-wrap gap-2">
        <button type="button" className="filter-button" ref={opener} onClick={() => setPicker(true)}>{copy.chooseVenue}</button>
        {venue && <button type="button" className="sm-action-link" onClick={() => setVenue(null)}>{copy.clearVenue}</button>}
      </div>
      {picker && <VenuePicker sportId={sport} country={country} selected={venue} sports={[{ id: sport, label: sportDomain(sport)?.label ?? sport }]}
        returnFocus={opener.current} onCancel={() => setPicker(false)} onConfirm={next => { setVenue(next); setPicker(false); }}
        unlisted={{ label: copy.clearVenue, select: () => { setVenue(null); setPicker(false); } }} />}
    </fieldset>
    <div className="grid gap-1 text-sm font-semibold">
      <label htmlFor={id + "-fee"}>{sessionVi.cost}</label>
      <select id={id + "-fee"} name="fee" className={field} defaultValue={fee} onChange={event => {
        const value = event.target.value;
        if (value === "estimate" || value === "free" || value === "shared" || value === "unknown") setFee(value);
      }}>
        {Object.entries(sessionVi.costs).map(([id,label]) => <option key={id} value={id}>{label}</option>)}
      </select>
    </div>
    {fee === "estimate" && <div className="grid grid-cols-2 gap-2">
      <label className="grid min-w-0 gap-1 text-sm">{sessionVi.amount}
        <input type="number" name="amount" className={field} min={1} max={5000000} required
          defaultValue={initial?.terms.fee.cost === "estimate" ? initial.terms.fee.amount : undefined} />
      </label>
      <label className="grid min-w-0 gap-1 text-sm">{sessionVi.unit}
        <select name="unit" className={field} defaultValue={initial?.terms.fee.cost === "estimate" ? initial.terms.fee.unit : "person"}>
          <option value="person">{sessionVi.perPerson}</option><option value="session">{sessionVi.perSession}</option>
        </select>
      </label>
    </div>}
  </MatchActionForm>;
}
