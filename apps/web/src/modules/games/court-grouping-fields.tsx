"use client";

import { useState } from "react";
import { courtRotationVi } from "@/i18n/court-rotation-vi";
import { pickleballV5Vi } from "@/i18n/pickleball-v5-vi";
import { formatDupr } from "./pickleball/plan";
import type { CourtGrouping, CourtRotation } from "./court-rotation";

const copy = courtRotationVi.skillGroups;

export function CourtSkillRating({ rating }: { rating: CourtRotation["people"][number]["pickleballRating"] }) {
  if (!rating) return null;
  const label = rating.value !== null ? pickleballV5Vi.courtRating(formatDupr(rating.value))
    : rating.declared ? pickleballV5Vi.declareNr : pickleballV5Vi.ratingUnknown;
  return <span className="block text-xs text-slate-600">{label}</span>;
}

function place(map: Record<string, string>, key: string, group: string) {
  const next = { ...map };
  if (group) next[key] = group;
  else delete next[key];
  return next;
}

export function CourtGroupingFields({ grouping, courts, people }: {
  grouping: CourtGrouping; courts: CourtRotation["courts"]; people: CourtRotation["people"];
}) {
  const [plan, setPlan] = useState(grouping);
  const groups = Object.entries(plan.groups);
  const ungroupedCourt = courts.findIndex((_, index) => !plan.courts[index + 1]) + 1;
  const displayName = (label: string, index: number) => label.trim() || copy.name(index + 1);
  const options = <>
    <option value="">{copy.unassigned}</option>
    {groups.map(([id, label], index) => <option key={id} value={id}>{displayName(label, index)}</option>)}
  </>;
  const submission = { ...plan, groups: Object.fromEntries(groups.map(([id, label]) => [id, label.trim()])) };

  return <>
    <input type="hidden" name="draft" value={JSON.stringify(submission)} />
    <p className="text-sm text-slate-600">{copy.hint}</p>
    {groups.map(([id, name], index) => <div key={id} className="flex flex-wrap items-end gap-2">
      <label className="field-label min-w-0 flex-1">{copy.name(index + 1)}
        <input type="text" required maxLength={32} placeholder={copy.placeholder} value={name} onChange={event => {
          const label = event.target.value;
          setPlan(previous => ({ ...previous, groups: { ...previous.groups, [id]: label } }));
        }} />
      </label>
      <button type="button" className="filter-button" aria-label={copy.removeNamed(displayName(name, index))} onClick={() => {
        setPlan(previous => ({
          groups: place(previous.groups, id, ""),
          courts: Object.fromEntries(Object.entries(previous.courts).filter(([, group]) => group !== id)),
          seats: Object.fromEntries(Object.entries(previous.seats).filter(([, group]) => group !== id)),
        }));
      }}>{copy.remove}</button>
    </div>)}
    <button type="button" className="filter-button justify-self-start" disabled={!ungroupedCourt} onClick={() => {
      const id = crypto.randomUUID();
      setPlan(previous => ({
        ...previous, groups: { ...previous.groups, [id]: "" }, courts: { ...previous.courts, [ungroupedCourt]: id },
      }));
    }}>{copy.add}</button>
    {groups.length > 0 && <>
      <fieldset className="grid min-w-0 gap-2 sm:grid-cols-2">
        <legend className="mb-2 text-sm font-semibold">{copy.courts}</legend>
        {courts.map((label, index) => {
          const key = String(index + 1);
          return <label className="field-label min-w-0" key={key}>{label || courtRotationVi.court(index + 1)}
            <select name={`group-court-${key}`} value={plan.courts[key] ?? ""} onChange={event => {
              const group = event.target.value;
              setPlan(previous => ({ ...previous, courts: place(previous.courts, key, group) }));
            }}>{options}</select>
          </label>;
        })}
      </fieldset>
      <fieldset className="grid min-w-0 gap-2 sm:grid-cols-2">
        <legend className="mb-2 text-sm font-semibold">{copy.people}</legend>
        {people.map(person => <label className="field-label min-w-0" key={person.key}>
          <span className="break-words">{person.label}<CourtSkillRating rating={person.pickleballRating} /></span>
          <select name={`group-seat-${person.key}`} value={plan.seats[person.key] ?? ""} onChange={event => {
            const group = event.target.value;
            setPlan(previous => {
              const seats = place(previous.seats, person.key, group);
              return { ...previous, seats: person.pairedWith ? place(seats, person.pairedWith, group) : seats };
            });
          }}>{options}</select>
        </label>)}
      </fieldset>
    </>}
  </>;
}
