"use client";

import { useRef, useState } from "react";
import dynamic from "next/dynamic";
import { MapPin } from "lucide-react";
import type { Country } from "@/modules/map/country";
import type { Point } from "@/modules/map/search";
import { FilterDialog } from "@/modules/ui/filter-dialog";
import { vi } from "@/i18n/vi";
import { sessionLocationVi as copy } from "@/i18n/session-location-vi";
import { parsePublicCoordinate, type StoredSessionLocation } from "./session-location";

const LocationMap = dynamic(() => import("@/modules/map/map-canvas").then(module => module.MapCanvas), { ssr: false });
const field = "min-h-11 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 font-normal";

export function SessionPlaceFields({ kind, country, initialCity, initial }: {
  kind: "meeting" | "facility";
  country: Country;
  initialCity?: string;
  initial?: StoredSessionLocation;
}) {
  const [cityId, setCityId] = useState(initial?.cityId ?? initialCity ?? "");
  const [name, setName] = useState(initial?.name ?? "");
  const [address, setAddress] = useState(initial?.address ?? "");
  const [longitude, setLongitude] = useState(initial?.point.lng.toString() ?? "");
  const [latitude, setLatitude] = useState(initial?.point.lat.toString() ?? "");
  const [acknowledged, setAcknowledged] = useState(false);
  const [mapOpen, setMapOpen] = useState(false);
  const [draftPoint, setDraftPoint] = useState<Point | null>(null);
  const [mapFocus, setMapFocus] = useState<Point | null>(null);
  const launcher = useRef<HTMLButtonElement>(null);
  const city = country.anchors.find(anchor => anchor.id === cityId);
  const lng = parsePublicCoordinate(longitude);
  const lat = parsePublicCoordinate(latitude);
  const point = Number.isFinite(lng) && Number.isFinite(lat) ? { lng, lat } : null;

  function openMap() {
    if (!city) return;
    setDraftPoint(point);
    setMapFocus(point ?? city.point);
    setMapOpen(true);
  }

  return <div className="grid gap-3">
    <label className="grid gap-1 text-sm font-semibold">
      {copy.province}
      <select required name="location_city_id" className={field} value={cityId} onChange={event => {
        setCityId(event.target.value);
        setLongitude("");
        setLatitude("");
      }}>
        <option value="">{copy.chooseProvince}</option>
        {country.anchors.map(anchor => <option key={anchor.id} value={anchor.id}>{anchor.label}</option>)}
      </select>
    </label>
    <label className="grid gap-1 text-sm font-semibold">
      {copy.name[kind]}
      <input name="location_name" className={field} required minLength={3} maxLength={160} value={name} onChange={event => setName(event.target.value)} />
    </label>
    <label className="grid gap-1 text-sm font-semibold">
      {copy.address}
      <input name="location_address" className={field} required minLength={5} maxLength={250} value={address} onChange={event => setAddress(event.target.value)} />
    </label>
    <p className="text-sm text-slate-600">{copy.pinHelp}</p>
    <button className="filter-button justify-self-start" type="button" ref={launcher} disabled={!city} aria-expanded={mapOpen} onClick={openMap}>
      <MapPin aria-hidden="true" size={17} />
      {copy.openMap}
    </button>
    <div className="grid grid-cols-2 gap-2">
      <label className="grid min-w-0 gap-1 text-sm font-semibold">
        {copy.longitude}
        <input name="location_lng" className={field} required inputMode="decimal" value={longitude} onChange={event => setLongitude(event.target.value)} />
      </label>
      <label className="grid min-w-0 gap-1 text-sm font-semibold">
        {copy.latitude}
        <input name="location_lat" className={field} required inputMode="decimal" value={latitude} onChange={event => setLatitude(event.target.value)} />
      </label>
    </div>
    <label className="flex min-h-11 items-center gap-2 text-sm">
      <input name="location_ack" type="checkbox" required checked={acknowledged} onChange={event => setAcknowledged(event.target.checked)} />
      {copy.acknowledge}
    </label>
    {mapOpen && mapFocus && <FilterDialog title={copy.pinHeading} applyLabel={copy.usePin} canApply={!!draftPoint}
      returnFocus={launcher.current} onCancel={() => setMapOpen(false)} onApply={() => {
        if (!draftPoint) return;
        setLongitude(draftPoint.lng.toFixed(6));
        setLatitude(draftPoint.lat.toFixed(6));
        setMapOpen(false);
      }}>
      <LocationMap labels={vi}
        state={{
          focus: mapFocus, pin: draftPoint, canPin: true, countryBounds: country.bounds, radiusKm: 1,
          venues: [], selectedVenueId: null, venueButtonLabel: marker => marker.name,
        }}
        events={{ onPin: setDraftPoint, onBounds: () => {}, onVenue: () => {} }}
      />
      {draftPoint && <p role="status" className="text-sm">{copy.selected}</p>}
    </FilterDialog>}
  </div>;
}
