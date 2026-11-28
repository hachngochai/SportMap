"use client";

import {useEffect, useRef, useState} from "react";
import {v6Vi} from "@/i18n/v6-vi";
import {approximateDevicePoint} from "@/modules/map/device-location";
import {useDeviceLocation} from "@/modules/map/use-device-location";
import type {Bounds} from "@/modules/map/search";
import {playCell} from "@/modules/players/play-area";

const copy = v6Vi.onboarding;

export function ProvinceSuggestion({bounds, apply}: {bounds: Bounds; apply: (city: string) => void}) {
  const pending = useRef<AbortController | null>(null);
  const [choices, setChoices] = useState<{id:string; label:string}[]>([]);
  const [state, setState] = useState<"idle" | "searching" | "error">("idle");
  const {locate, status} = useDeviceLocation({bounds, autoLocate:false, onLocated(device) {
    const point = approximateDevicePoint({
      longitude:device.coordinates.longitude, latitude:device.coordinates.latitude, accuracy:device.accuracyMeters,
    }, bounds);
    if (typeof point === "string") { setState("error"); return; }
    pending.current?.abort();
    const controller = new AbortController();
    pending.current = controller;
    setState("searching");
    void fetch("/api/discovery/play-area", {
      method:"POST", headers:{"Content-Type":"application/json"}, body:JSON.stringify(playCell(point)),
      signal:controller.signal, cache:"no-store",
    }).then(async response => {
      if (!response.ok) throw new Error();
      const {cities} = await response.json();
      if (controller.signal.aborted) return;
      setChoices(cities);
      setState(cities.length ? "idle" : "error");
    }).catch(() => { if (!controller.signal.aborted) setState("error"); });
  }});
  useEffect(() => () => pending.current?.abort(), []);
  useEffect(() => {
    if (status === "idle") pending.current?.abort();
  }, [status]);
  const locating = status === "locating" || (status === "located" && state === "searching");
  const failed = !["idle","locating","located"].includes(status) || state === "error";
  return <div className="grid gap-2">
    <button type="button" className="filter-button justify-self-start" disabled={locating}
      onClick={() => {setChoices([]); setState("idle"); locate();}}>{locating ? copy.gpsWorking : copy.gps}</button>
    {failed && <p role="status" className="text-sm">{copy.gpsUnavailable}</p>}
    {status === "located" && choices.map(city => <button type="button" className="sm-action-link justify-self-start"
      key={city.id} onClick={() => {setChoices([]); apply(city.id);}}>{copy.gpsSuggestion(city.label)}</button>)}
  </div>;
}
