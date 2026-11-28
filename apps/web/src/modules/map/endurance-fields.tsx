"use client";

import { useState } from "react";
import { sessionVi as copy } from "@/i18n/session-vi";
import { paceSeconds } from "@/modules/games/session-brief";
import { enduranceInput } from "./discovery-input";
import type { EnduranceFilter } from "./search";

export function EnduranceFields({ sport, value, onApply, draftOnly=false }: {
  sport: EnduranceFilter["sport"];
  value?: EnduranceFilter;
  onApply: (value?: EnduranceFilter) => void;
  draftOnly?: boolean;
}) {
  const [invalid, setInvalid] = useState(false);
  const running = sport === "running";
  const [targetValue, setTarget] = useState(() => {
    const target = value?.target;
    if (target === undefined) return "";
    return running ? `${Math.floor(target / 60)}:${String(target % 60).padStart(2, "0")}` : String(target);
  });
  const [distanceValue, setDistance] = useState(value?.distanceKm?.toString() ?? "");
  function update(target:string,distance:string){
    if(!draftOnly)return;
    if(!target&&!distance){setInvalid(false);onApply();return;}
    const parsed=enduranceInput.safeParse({sport,target:target?(running?paceSeconds(target):Number(target)):undefined,distanceKm:distance?Number(distance):undefined});
    setInvalid(!parsed.success);onApply(parsed.success?parsed.data:undefined);
  }
  const Container=draftOnly?"div":"form";

  return (
    <Container className="mt-4 grid gap-3" onSubmit={event => {
      event.preventDefault();
      const fields = new FormData(event.currentTarget as HTMLFormElement);
      const target = String(fields.get("target") ?? "").trim();
      const distance = String(fields.get("distance") ?? "").trim();
      if (!target && !distance) {
        onApply();
        setInvalid(false);
        return;
      }
      const parsed = enduranceInput.safeParse({
        sport,
        target: target ? (running ? paceSeconds(target) : Number(target)) : undefined,
        distanceKm: distance ? Number(distance) : undefined,
      });
      setInvalid(!parsed.success);
      if (parsed.success) onApply(parsed.data);
    }} onReset={(event) => {
      event.preventDefault();
      setTarget("");
      setDistance("");
      onApply();
      setInvalid(false);
    }}>
      <p className="text-sm font-semibold">{copy.enduranceHeading}</p>
      <div className="flex flex-wrap gap-3">
        <label className="field-label">{running ? copy.endurancePace : copy.enduranceSpeed}
          <input name="target" className="min-h-11 w-28 rounded-lg border border-slate-300 px-2"
            type={running ? "text" : "number"} placeholder={running ? "7:00" : "20"}
            value={targetValue} onChange={(event) => {setTarget(event.target.value);update(event.target.value,distanceValue);}}
            data-filter-validate={draftOnly||undefined} pattern={running?"(?:(?:0?[2-9]|[12][0-9]):[0-5][0-9]|30:00)":undefined}
            inputMode={running ? "text" : "decimal"} min={running ? undefined : 5} max={running ? undefined : 80} step="any" maxLength={5} />
        </label>
        <label className="field-label">{copy.enduranceDistance}
          <input name="distance" className="min-h-11 w-28 rounded-lg border border-slate-300 px-2"
            value={distanceValue} onChange={(event) => {setDistance(event.target.value);update(targetValue,event.target.value);}}
            data-filter-validate={draftOnly||undefined}
            type="number" min={running ? 0.5 : 1} max={running ? 200 : 1000} step="any" inputMode="decimal" />
        </label>
      </div>
      <p className="text-xs text-slate-600">{copy.enduranceHint}</p>
      {invalid && <p role="alert" className="text-sm text-red-800">{copy.enduranceError}</p>}
      {!draftOnly&&<div className="flex flex-wrap gap-2">
        <button type="submit" className="filter-button">{copy.enduranceApply}</button>
        {value && <button type="reset" className="sm-action-link">{copy.enduranceClear}</button>}
      </div>}
    </Container>
  );
}
