"use client";

import { useState,useEffect,useRef } from "react";
import {uxV3Vi as v3} from "@/i18n/ux-v3-vi";
import { playersVi as copy } from "@/i18n/players-vi";
import { vi } from "@/i18n/vi";
import dynamic from "next/dynamic";
import { PlacePicker } from "@/modules/map/place-picker";
import type { Bounds, Point } from "@/modules/map/search";
import { playCell, playCellBounds, playCellCenter } from "./play-area";
import {ProfileField,ProfileSelect} from "./profile-field";
import {ProvinceSuggestion} from "../onboarding/province-suggestion";
import {requestDeadline} from "@/modules/ui/request-deadline";
// MapLibre/Leaflet are browser-only and large: keep them out of the Worker's server bundle.
const MapCanvas = dynamic(() => import("@/modules/map/map-canvas").then(module => module.MapCanvas), { ssr: false, loading: () => <div aria-hidden="true" className="relative h-[350px] overflow-hidden rounded-2xl bg-emerald-50 sm:h-[470px] lg:h-[515px]" /> });

export function PlayAreaPicker({ cities, bounds, initialCity, initialCell, suggestProvince = false }: {
  cities: { id: string; label: string; point: Point }[]; bounds: Bounds;
  initialCity: string; initialCell: string | null; suggestProvince?: boolean;
}) {
  const [city, setCity] = useState(initialCity);
  const [cell, setCell] = useState(initialCell);
  const [focus, setFocus] = useState<Bounds | Point>(playCellCenter(initialCell) ?? cities.find(item=>item.id===initialCity)?.point ?? bounds);
  const [showMap, setShowMap] = useState(false);
  const [manualChanges, setManualChanges] = useState(0);
  const [resolution,setResolution]=useState<"idle"|"pending"|"error">("idle"),[parents,setParents]=useState<{id:string;label:string}[]>([]);
  const active=useRef<AbortController|null>(null);useEffect(()=>()=>active.current?.abort(),[]);
  const area = playCellBounds(cell);
  async function choose(point: Point,knownCity?:string) {
    setManualChanges(value => value + 1);
    const next = playCell(point);
    setCell(next);
    const center = playCellCenter(next);
    if (center) setFocus(center);
    active.current?.abort();setParents([]);
    if(knownCity&&cities.some(c=>c.id===knownCity)){setCity(knownCity);setResolution("idle");return;}
    setCity("");setResolution("pending");const request=new AbortController();active.current=request;
    const deadline=requestDeadline(request.signal,12_000);
    try{const response=await fetch("/api/discovery/play-area",{method:"POST",headers:{"Content-Type":"application/json"},cache:"no-store",body:JSON.stringify(next),signal:deadline.signal});if(!response.ok)throw new Error();const data=await response.json();if(request.signal.aborted)return;if(data.cities.length===1){setCity(data.cities[0].id);setResolution("idle");}else{setParents(data.cities);setResolution("error");}}catch{if(!request.signal.aborted)setResolution("error");}finally{deadline.dispose();}
  }
  function selectCity(id: string) {
    const selected = cities.find(item => item.id === id);
    if (!selected) return;
    setManualChanges(value => value + 1);
    active.current?.abort();setResolution("idle");setParents([]);setCity(id);setCell(null);setFocus(selected.point);
  }
  return <fieldset className="grid min-w-0 gap-3">
    <legend className="mb-2 text-sm font-semibold">{copy.city}</legend>
    <ProfileField name="target_city"><label className="grid gap-1 text-sm font-semibold">{copy.region} · {v3.required}
      <ProfileSelect errorField="target_city" name="city" required value={city} onChange={event=>selectCity(event.target.value)}
        className="min-h-11 rounded-lg border border-slate-300 bg-white px-3 py-2">
        <option value="" disabled>{copy.chooseRegion}</option>
        {cities.map(item=><option key={item.id} value={item.id}>{item.label}</option>)}
      </ProfileSelect>
    </label></ProfileField>
    {suggestProvince && <ProvinceSuggestion key={manualChanges} bounds={bounds} apply={selectCity}/>}
    <ProfileField name="target_cell">
    <p className="text-xs text-slate-600">{v3.areaConditional}</p>
    <PlacePicker labels={vi} onSelect={place=>void choose(place.point,place.cityId)} />
    <input type="hidden" name="play_cell" value={cell ?? ""} />
    <div data-area-pending={resolution==="pending"} data-area-error={resolution==="error"}>
    {resolution==="pending"&&<p role="status">{v3.areaResolving}</p>}{resolution==="error"&&<p role="alert">{v3.areaUnknown}</p>}
    {parents.map(parent=><button key={parent.id} type="button" className="filter-button" onClick={()=>{setCity(parent.id);setResolution("idle");}}>{parent.label}</button>)}
    {cell&&city&&<p role="status" className="text-sm">{v3.areaParent}: {cities.find(c=>c.id===city)?.label}</p>}</div>
    <p role="status" className="text-sm text-slate-700">{area ? copy.areaSelected : copy.areaRequired}</p>
    <div className="flex flex-wrap gap-2">
      <button type="button" className="filter-button" aria-expanded={showMap} onClick={()=>setShowMap(!showMap)}>{showMap ? copy.hideMap : copy.openMap}</button>
      {cell && <button type="button" className="sm-action-link" onClick={()=>{active.current?.abort();setCell(null);setResolution("idle");}}>{copy.clearArea}</button>}
    </div>
    {showMap && <MapCanvas state={{ countryBounds:bounds,focus, pin:null, areaBounds:area, radiusKm:1, canPin:true, venues:[], selectedVenueId:null, venueButtonLabel:()=>"" }}
      events={{onPin:point=>void choose(point),onBounds:()=>{},onVenue:()=>{}}} labels={vi} />}
    </ProfileField>
  </fieldset>;
}
