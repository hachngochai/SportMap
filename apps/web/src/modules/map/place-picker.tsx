"use client";

import { useEffect, useId, useMemo, useRef, useState } from "react";
import { MapPin, Navigation, X } from "lucide-react";
import { SearchBar } from "@/modules/ui/search-bar";
import { filterPlaces, validSearchText, type SearchPlace } from "./places";
import { uxV4Vi } from "@/i18n/ux-v4-vi";
import { discoveryVi } from "@/i18n/discovery-vi";
import { distanceKm, type SearchArea } from "./search";
import { requestDeadline } from "../ui/request-deadline";

type Labels = {
  placeSearch: string;
  placePlaceholder: string;
  placeEmpty: string;
  placeHelp: string;
  placeSubmit: string;
  placeSearching: string;
  placeFailed: string;
  geocodeSubmit: string;
  geocodeHelp: string;
  geocodeAttribution: string;
  geocodeFailed: string;
};

type Lookup = ({ status: "pending" | "failed" } | { status: "done"; places: SearchPlace[] }) & { external: boolean };

const distFmt = new Intl.NumberFormat("vi-VN", { maximumFractionDigits: 1 });

function areaSig(area?: SearchArea) {
  if (!area) return "";
  if (area.mode === "radius") return `r:${area.center.lng.toFixed(4)}:${area.center.lat.toFixed(4)}:${area.radiusKm}`;
  if (area.mode === "region") return `reg:${area.regionId}`;
  return `b:${area.bounds.west.toFixed(3)}:${area.bounds.south.toFixed(3)}:${area.bounds.east.toFixed(3)}:${area.bounds.north.toFixed(3)}`;
}

export function PlacePicker({
  places,
  onSelect,
  onSelectVenue,
  labels,
  canGeocode = false,
  area,
  sportId,
  onClearRadius,
}: {
  canGeocode?: boolean;
  places?: readonly SearchPlace[];
  onSelect: (place: SearchPlace) => void;
  onSelectVenue?: (place: SearchPlace) => void;
  labels: Labels;
  area?: SearchArea;
  sportId?: string;
  onClearRadius?: () => void;
}) {
  const id = useId();
  const [query, setQuery] = useState("");
  const term = query.trim();
  const valid = validSearchText(term);
  const [ready, setReady] = useState(false);
  useEffect(() => setReady(true), []);
  const [lookup, setLookup] = useState<Lookup | null>(null);
  const active = useRef<AbortController | null>(null);
  const scopeKey = areaSig(area) + "|" + (sportId ?? "");

  useEffect(() => () => active.current?.abort(), []);

  function changeQuery(value: string) {
    active.current?.abort();
    setLookup(null);
    setQuery(value);
  }

  async function searchPlaces(external = false, overrideUnscoped = false) {
    const q = query.trim();
    if (!validSearchText(q) || q.length < 2) return;
    const request = new AbortController();
    active.current?.abort();
    active.current = request;
    setLookup({ status: "pending", external });
    const deadline = requestDeadline(request.signal, 12_000);
    try {
      const effectiveArea = overrideUnscoped ? undefined : area;
      const body = external
        ? q
        : effectiveArea || sportId
          ? { query: q, ...(effectiveArea ? { area: effectiveArea } : {}), ...(sportId ? { sportId } : {}) }
          : q;
      const response = await fetch(external ? "/api/discovery/geocode" : "/api/discovery/places", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
        signal: deadline.signal,
      });
      if (!response.ok) throw new Error("Catalog search failed");
      const data = (await response.json()) as { places: SearchPlace[] };
      if (!request.signal.aborted) setLookup({ status: "done", external, places: data.places });
    } catch {
      if (!request.signal.aborted) setLookup({ status: "failed", external });
    } finally {
      deadline.dispose();
    }
  }

  // Live Google-Maps-style autocomplete inside the Map panel (respects active radius & sport!)
  useEffect(() => {
    if (places || !ready || !valid || term.length < 2) return;
    const timer = setTimeout(() => {
      void searchPlaces(false);
    }, 220);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [term, valid, ready, places, scopeKey]);

  const sampleMatches = useMemo(() => {
    if (!places || !valid || !term) return null;
    let scoped: readonly SearchPlace[] = places;
    if (area?.mode === "radius") {
      scoped = places.flatMap((place) => {
        if (place.id.startsWith("city:")) return [place];
        const d = distanceKm(area.center, place.point);
        return d <= area.radiusKm ? [{ ...place, distanceKm: Number(d.toFixed(1)) }] : [];
      });
    }
    return filterPlaces(scoped, term);
  }, [places, valid, term, area]);

  const matches = places ? sampleMatches : lookup?.status === "done" ? lookup.places : null;
  const venueMatches = matches ? matches.filter((p) => p.id.startsWith("venue:")) : [];
  const cityMatches = matches ? matches.filter((p) => !p.id.startsWith("venue:")) : [];
  const radiusKm = area?.mode === "radius" ? area.radiusKm : null;

  function pickPlace(place: SearchPlace) {
    if (place.id.startsWith("venue:") && onSelectVenue) {
      onSelectVenue(place);
    } else {
      onSelect(place);
    }
    changeQuery("");
  }

  return (
    <div className="mb-1">
      <div className="relative">
        <SearchBar
          id={id}
          label={labels.placeSearch}
          input={{
            readOnly: !ready,
            maxLength: 100,
            value: query,
            "aria-invalid": !valid || undefined,
            "aria-errormessage": !valid ? id + "-error" : undefined,
            onChange: (event) => changeQuery(event.target.value),
            onKeyDown: (event) => {
              if (event.key === "Enter" && !event.nativeEvent.isComposing) {
                event.preventDefault();
                if (!places) void searchPlaces(false);
              } else if (event.key === "Escape") {
                changeQuery("");
              }
            },
            placeholder: labels.placePlaceholder,
            "aria-describedby": id + "-help",
          }}
          submit={
            places
              ? undefined
              : {
                  label: labels.placeSubmit,
                  disabled: !ready || !valid || term.length < 2 || lookup?.status === "pending",
                  onClick: () => void searchPlaces(false),
                }
          }
        />
        {query.length > 0 && (
          <button
            type="button"
            className="sm-map-search-clear"
            aria-label={uxV4Vi.removeText}
            onClick={() => changeQuery("")}
          >
            <X size={14} aria-hidden="true" />
          </button>
        )}
      </div>
      {!valid && (
        <p id={id + "-error"} role="alert">
          {uxV4Vi.invalidSearch}
        </p>
      )}
      <p id={id + "-help"} className="mt-1 text-xs text-slate-600">
        {radiusKm ? discoveryVi.radiusScope(radiusKm) : labels.placeHelp}
      </p>
      {!places && lookup?.status === "pending" && (
        <p role="status" className="mt-2 text-sm text-slate-600">
          {labels.placeSearching}
        </p>
      )}
      {!places && lookup?.status === "failed" && (
        <p role="status" className="mt-2 text-sm text-amber-800">
          {lookup.external ? labels.geocodeFailed : labels.placeFailed}
        </p>
      )}
      {canGeocode && lookup?.status === "done" && !lookup.external && lookup.places.length === 0 && !radiusKm && (
        <div className="mt-2">
          <p className="text-xs text-slate-600">{labels.geocodeHelp}</p>
          <button type="button" className="filter-button mt-2" onClick={() => void searchPlaces(true)}>
            {labels.geocodeSubmit}
          </button>
        </div>
      )}
      {lookup?.status === "done" && lookup.external && lookup.places.length > 0 && (
        <a href="https://www.openstreetmap.org/copyright" className="mt-2 block text-xs underline">
          {labels.geocodeAttribution}
        </a>
      )}
      {matches && term && (
        <div className="mt-2 overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
          {venueMatches.length > 0 && (
            <div>
              <p className="border-b border-slate-100 bg-slate-50 px-3 py-1.5 text-[11px] font-bold uppercase tracking-wide text-slate-500">
                {radiusKm ? discoveryVi.mapPlacesInScope(radiusKm) : discoveryVi.mapPlacesInRegion}
              </p>
              <ul className="divide-y divide-slate-100">
                {venueMatches.map((place) => {
                  const [title, ...rest] = place.label.split(" · ");
                  return (
                    <li key={place.id}>
                      <button
                        type="button"
                        className="flex min-h-11 w-full items-start gap-2 px-3 py-2 text-left text-sm hover:bg-emerald-50/70"
                        onClick={() => pickPlace(place)}
                      >
                        <MapPin size={15} aria-hidden="true" className="mt-0.5 shrink-0 text-emerald-700" />
                        <span className="min-w-0 flex-1">
                          <span className="block font-semibold text-slate-900">{title}</span>
                          {rest.length > 0 && <span className="block text-xs text-slate-600">{rest.join(" · ")}</span>}
                        </span>
                        {typeof place.distanceKm === "number" && (
                          <span className="shrink-0 rounded-full bg-emerald-50 px-2 py-0.5 text-[11px] font-bold text-emerald-800">
                            {distFmt.format(place.distanceKm)} km
                          </span>
                        )}
                      </button>
                    </li>
                  );
                })}
              </ul>
            </div>
          )}

          {radiusKm && venueMatches.length === 0 && (
            <div className="border-b border-slate-100 bg-amber-50/70 p-3 text-xs text-slate-700">
              <p>{discoveryVi.mapEmptyInRadius(radiusKm)}</p>
              {onClearRadius && (
                <button
                  type="button"
                  className="mt-2 inline-flex items-center gap-1 rounded-full border border-emerald-700 bg-white px-3 py-1 text-xs font-bold text-emerald-800 hover:bg-emerald-50"
                  onClick={() => {
                    onClearRadius();
                    if (!places) void searchPlaces(false, true);
                  }}
                >
                  <X size={12} aria-hidden="true" />
                  {discoveryVi.mapClearRadiusAndSearch}
                </button>
              )}
            </div>
          )}

          {cityMatches.length > 0 && (
            <div>
              <p className="border-b border-slate-100 bg-slate-50 px-3 py-1.5 text-[11px] font-bold uppercase tracking-wide text-slate-500">
                {discoveryVi.mapMoveRegion}
              </p>
              <ul className="divide-y divide-slate-100">
                {cityMatches.map((place) => (
                  <li key={place.id}>
                    <button
                      type="button"
                      className="flex min-h-11 w-full items-center gap-2 px-3 py-2 text-left text-sm font-semibold text-emerald-800 hover:bg-emerald-50/70"
                      onClick={() => pickPlace(place)}
                    >
                      <Navigation size={14} aria-hidden="true" className="shrink-0 text-emerald-700" />
                      <span className="min-w-0 flex-1">{place.label}</span>
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {venueMatches.length === 0 && cityMatches.length === 0 && !radiusKm && (
            <p role="status" className="p-3 text-sm text-slate-600">
              {labels.placeEmpty}
            </p>
          )}
        </div>
      )}
    </div>
  );
}
