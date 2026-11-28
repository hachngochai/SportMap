"use client";
import {LocateFixed} from "lucide-react";
import {deviceLocationVi as copy} from "@/i18n/device-location-vi";
import type {DeviceLocationStatus} from "./use-device-location";

export function LocationControl({status,prompt=false,onLocate,onDismiss}:{status:DeviceLocationStatus;prompt?:boolean;onLocate:()=>void;onDismiss?:()=>void}) {
  return <section aria-label={copy.locate} className="my-3 rounded-xl border border-slate-200 bg-slate-50 p-3">
    {prompt&&status==="idle"&&<><p className="text-sm font-semibold">{copy.question}</p><p className="mt-1 text-xs text-slate-600">{copy.help}</p></>}
    <div className="mt-2 flex flex-wrap items-center gap-2">
      <button type="button" className="filter-button" disabled={status==="locating"} onClick={onLocate}><LocateFixed aria-hidden="true" size={16}/>{prompt&&status==="idle"?copy.allow:copy.locate}</button>
      {prompt&&status==="idle"&&onDismiss&&<button type="button" className="sm-action-link" onClick={onDismiss}>{copy.later}</button>}
    </div>
    {copy.statuses[status]&&<p role="status" className="mt-2 text-sm text-slate-600">{copy.statuses[status]}</p>}
  </section>;
}
