"use client";

import { useId, useState } from "react";
import { formatPace, sessionVi as copy } from "@/i18n/session-vi";
import { paceSeconds } from "./session-brief";

export function PaceCheck({ fastest, slowest }: { fastest: number; slowest: number }) {
  const id = useId();
  const [input, setInput] = useState("");
  const value = input.trim();
  const seconds = paceSeconds(value);
  const invalid = value !== "" && (!Number.isFinite(seconds) || seconds < 120 || seconds > 1800);
  let result = "";
  if (invalid) result = copy.paceCheckInvalid;
  else if (value && seconds > slowest) result = copy.paceCheckFaster(formatPace(slowest));
  else if (value && seconds < fastest) result = copy.paceCheckSlower(formatPace(fastest));
  else if (value) result = copy.paceCheckWithin;

  return (
    <details className="mt-3 rounded-lg border border-slate-200 p-3 text-sm">
      <summary className="cursor-pointer font-semibold">{copy.paceCheckHeading}</summary>
      <label htmlFor={id} className="mt-3 block font-semibold">{copy.paceCheckLabel}</label>
      <input
        id={id} type="text" inputMode="text" maxLength={5} autoComplete="off"
        value={input} onChange={event => setInput(event.target.value)} placeholder="7:00"
        aria-invalid={invalid} aria-describedby={id + "-hint " + id + "-result"}
        className="mt-1 min-h-11 w-28 rounded-lg border border-slate-300 bg-white px-2"
      />
      <p id={id + "-hint"} className="mt-2 text-xs text-slate-600">{copy.paceCheckHint}</p>
      <p id={id + "-result"} role="status" aria-atomic="true" className={result ? "mt-2 font-medium" : undefined}>
        {result}
      </p>
    </details>
  );
}
