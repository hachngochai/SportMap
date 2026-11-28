"use client";
import {LocateFixed,MapPin} from "lucide-react";
import {deviceLocationVi as copy} from "@/i18n/device-location-vi";
import type {useDeviceLocation} from "./use-device-location";
import {discoveryV2Vi} from "@/i18n/discovery-v2-vi";
import {uxV4Vi as v4} from "@/i18n/ux-v4-vi";

export function MapLocationLegend({compact=false}:{compact?:boolean}){
  const help=<><ul aria-label={copy.legend} className="mt-2 flex flex-wrap gap-x-4 gap-y-2 text-xs text-slate-600">
      <li className="flex items-center gap-2"><span aria-hidden="true" className="self-map-marker shrink-0"/>{copy.selfMarker}</li>
      <li className="flex items-center gap-2"><span aria-hidden="true" className="search-map-marker shrink-0"/>{copy.searchMarker}</li>
      <li className="flex items-center gap-2"><MapPin aria-hidden="true" size={20}/>{copy.venueMarker}</li>
      <li className="flex items-center gap-2"><span aria-hidden="true" className="grid size-6 place-items-center rounded-full border text-xs">3</span>{copy.clusterMarker}</li>
    </ul><p className="mt-2 text-sm text-slate-600">{copy.help}</p></>;
  return compact?<details className="map-privacy-help"><summary className="cursor-pointer py-2 text-sm">{discoveryV2Vi.privacy}</summary>{help}</details>:help;
}

export function MapLocationControls({location,onSearch}:{location:ReturnType<typeof useDeviceLocation>;onSearch:()=>void}){
  const manual=(button:HTMLElement)=>{location.cancel();const field=button.closest('.area-editor')?.querySelector<HTMLInputElement>('input[type="search"]')??document.querySelector<HTMLSelectElement>('#legacy-search-city');field?.focus();};
  return <>
    <button type="button" className="map-locate-button filter-button" aria-label={copy.locate} title={copy.locate} disabled={location.status==="locating"} onClick={()=>location.locate(false)}><LocateFixed aria-hidden="true" size={20}/></button>
    {location.status!=="idle"&&<section className="map-location-feedback" aria-label={v4.locationTitle}>
      <p role="status" aria-live="polite" className="text-sm">{copy.statuses[location.status]}</p>
      {!["located","locating"].includes(location.status)&&<div className="map-location-actions flex flex-wrap gap-2"><button type="button" className="filter-button" onClick={()=>location.locate(false)}>{v4.retry}</button><button type="button" className="sm-action-link" onClick={e=>manual(e.currentTarget)}>{v4.searchManual}</button></div>}
      {location.device&&<button type="button" className="filter-button" onClick={onSearch}>{copy.searchHere}</button>}
    </section>}
  </>;
}
