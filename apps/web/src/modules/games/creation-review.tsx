"use client";

import { useRef, useState } from "react";
import { FilterDialog } from "@/modules/ui/filter-dialog";
import { participationVi } from "@/i18n/participation-vi";
import { sessionPresetVi } from "@/i18n/session-presets-vi";
import { sessionLocationVi } from "@/i18n/session-location-vi";
import { formatCost } from "@/i18n/session-vi";
import { vi } from "@/i18n/vi";
import { timeZoneLabel } from "@/i18n/time-zone";
import { briefFromForm, briefSchema } from "./session-brief";
import type { SessionLocationKind } from "./session-location";

type Review = { title: string; start: string; place: string; slots: string; cost: string };
const wallTime = new Intl.DateTimeFormat("vi-VN", { dateStyle: "long", timeStyle: "short", timeZone: "UTC" });

export function CreationReview({ sport, sportLabel, timeZone, locationKind, place, pending }: {
  sport: string; sportLabel: string; timeZone: string; locationKind: SessionLocationKind; place?: string; pending: boolean;
}) {
  const opener = useRef<HTMLButtonElement>(null);
  const [review, setReview] = useState<Review | null>(null);
  return <>
    <button ref={opener} type="button" className="filter-button" disabled={pending} onClick={event => {
      const form = event.currentTarget.form;
      if (!form || !form.reportValidity()) return;
      const data = new FormData(form);
      const start = new Date(String(data.get("local_start")) + "Z");
      if (Number.isNaN(start.valueOf())) return;
      const brief = briefSchema(sport).safeParse(briefFromForm(data));
      setReview({
        title: String(data.get("game_name") ?? ""), start: wallTime.format(start),
        place: place || String(data.get("location_name") || sessionPresetVi.draftLocation),
        slots: vi.spots(Number(data.get("slots"))), cost: brief.success ? formatCost(brief.data) : participationVi.create.unspecified,
      });
    }}>{sessionPresetVi.preview}</button>
    {review && <FilterDialog title={sessionPresetVi.preview} returnFocus={opener.current}
      canApply={!pending} applyLabel={participationVi.create.submit} onCancel={() => setReview(null)} onApply={() => {
        setReview(null);
        opener.current?.form?.requestSubmit();
      }}>
      <div className="grid gap-2 text-sm">
        <h3 className="break-words text-lg font-bold">{review.title}</h3>
        <p>{sportLabel}</p>
        <p>{review.start} · {timeZoneLabel(timeZone)}</p>
        <p className="break-words font-semibold">{review.place}</p>
        {locationKind !== "catalog" && <p className="text-slate-600">{sessionLocationVi.labels[locationKind]}</p>}
        <p>{review.slots} · {review.cost}</p>
      </div>
    </FilterDialog>}
  </>;
}
