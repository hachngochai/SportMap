"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import { useActionState, useEffect, useMemo, useState } from "react";
import type { Sport } from "@/modules/games/contracts";
const MapCanvas = dynamic(() => import("@/modules/map/map-canvas").then(module => module.MapCanvas), { ssr: false });
import type { MapViewState } from "@/modules/map/providers/contract";
import type { Bounds } from "@/modules/map/search";
import { vi } from "@/i18n/vi";
import { radarVi as copy } from "@/i18n/radar-vi";
import { updateReadyRadar } from "./actions";
import { nextRadarRefresh, type RadarSnapshot } from "./radar-types";
import { cueMascot } from "@/modules/ui/mascot-motion";

const mapEvents = { onPin() {}, onVenue() {}, onBounds() {} };
const mapLabels = { ...vi, mapLabel: copy.mapLabel };

export function ReadyRadar({ initial, sports, renderedAt, ownArea }: {
  initial: RadarSnapshot; sports: Sport[]; renderedAt: number; ownArea: Bounds | null;
}) {
  const [state, action, pending] = useActionState(updateReadyRadar, { snapshot: initial, outcome: null });
  const [openedScan, setOpenedScan] = useState<number | null>(null);
  const [now, setNow] = useState(renderedAt);
  const { snapshot, outcome } = state;
  const expiresAt = snapshot?.expiresAt ?? null;
  const scanExpiresAt = outcome?.status === "scan" ? outcome.expiresAt : null;
  const mapState = useMemo<MapViewState | null>(() => ownArea && ({
    focus: ownArea, areaBounds: ownArea, radiusKm: 1, pin: null, canPin: false,
    venues: [], selectedVenueId: null, venueButtonLabel: () => "",
  }), [ownArea]);

  useEffect(() => {
    let timer: number | undefined;
    const tick = () => {
      window.clearTimeout(timer);
      const current = Date.now();
      setNow(current);
      const delay = nextRadarRefresh(current, expiresAt, scanExpiresAt);
      if (delay !== null) timer = window.setTimeout(tick, delay);
    };
    tick();
    document.addEventListener("visibilitychange", tick);
    return () => {
      window.clearTimeout(timer);
      document.removeEventListener("visibilitychange", tick);
    };
  }, [expiresAt, scanExpiresAt]);

  if (!snapshot) return null;
  const inWindow = (snapshot.expiresAt ?? 0) > now;
  const active = inWindow && Boolean(snapshot.sport);
  const activeLabel = sports.find(sport => sport.id === snapshot.sport)?.name.vi;
  const scan = active && !pending && outcome?.status === "scan" && outcome.expiresAt > now ? outcome : null;
  const remaining = Math.ceil(((snapshot.expiresAt ?? 0) - now) / 60000);

  return (
    <section className="mt-5 rounded-xl border border-slate-200 bg-white p-4" aria-labelledby="ready-radar-title">
      <h2 id="ready-radar-title" className="text-lg font-bold">{copy.title}</h2>
      <p className="mt-1 text-sm text-slate-600">{copy.description}</p>
      {!snapshot.eligible || sports.length === 0 ? (
        <p className="mt-2 text-sm">{copy.profileRequired} <Link prefetch={false} className="underline" href="/players/profile?from=players">{copy.profile}</Link></p>
      ) : (
        <form action={action} onSubmit={() => cueMascot("radar_hop")} className="mt-3">
          <fieldset disabled={pending} className="flex flex-wrap items-end gap-2">
            {active ? (
              <>
                <p className="w-full text-sm font-semibold">{copy.active} · {activeLabel} · {copy.expires} {remaining}</p>
                <button className="filter-button" name="operation" value="scan">{copy.scan}</button>
                <button className="filter-button" name="operation" value="stop">{copy.stop}</button>
              </>
            ) : inWindow ? (
              <p className="text-sm">{copy.cooldown} {copy.expires} {remaining}.</p>
            ) : (
              <>
                <label className="grid gap-1 text-sm font-semibold">
                  {copy.sport}
                  <select name="sport" className="min-h-11 rounded-lg border border-slate-300 px-3">
                    {sports.map(sport => <option key={sport.id} value={sport.id}>{sport.name.vi}</option>)}
                  </select>
                </label>
                <button className="primary-button" name="operation" value="start">{copy.start}</button>
              </>
            )}
          </fieldset>
        </form>
      )}
      <div aria-live="polite">
        {scan && <p className="mt-2 text-sm">{scan.hasGroup ? copy.group : copy.empty}</p>}
        {scan?.hasGroup && <Link className="sm-action-link mt-2" href="/intents">{copy.intents}</Link>}
        {outcome?.status === "failed" && <p className="mt-2 text-sm text-red-800">{copy.failed}</p>}
        {outcome?.status === "scanLimited" && active && <p className="mt-2 text-sm">{copy.scanLimited}</p>}
      </div>
      {scan?.hasGroup && mapState && (
        <div className="mt-3">
          <button type="button" className="filter-button" aria-expanded={openedScan === scan.expiresAt}
            onClick={() => setOpenedScan(openedScan === scan.expiresAt ? null : scan.expiresAt)}>
            {openedScan === scan.expiresAt ? copy.hideMap : copy.showMap}
          </button>
          {openedScan === scan.expiresAt && <div className="mt-2">
            <p className="mb-2 text-xs text-slate-600">{copy.mapHelp}</p>
            <MapCanvas state={mapState} events={mapEvents} labels={mapLabels} />
          </div>}
        </div>
      )}
    </section>
  );
}
