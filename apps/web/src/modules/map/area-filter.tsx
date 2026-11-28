"use client";
import { LayoutGrid, MapPin, Navigation, RotateCcw, ScanSearch, X } from "lucide-react";
import { uxV3Vi as v3 } from "@/i18n/ux-v3-vi";
import { discoveryVi } from "@/i18n/discovery-vi";
import { redesignVi } from "@/i18n/redesign-vi";
import { useEffect, useMemo, useRef, useState } from "react";
import { discoveryV2Vi as copy } from "@/i18n/discovery-v2-vi";
import { aaVi } from "@/i18n/aa-vi";
import type { Sport } from "@/modules/games/contracts";
import { SportIcon } from "@/modules/ui/sport-icon";
import { MapLocationControls, MapLocationLegend } from "./map-location-controls";
import { deviceSearchCenter, deviceMapPoint } from "./location-types";
import { vi } from "@/i18n/vi";
import { PlacePicker } from "./place-picker";
import dynamic from "next/dynamic";
// MapLibre/Leaflet are browser-only and large: keep them out of the Worker's server bundle.
const MapCanvas = dynamic(() => import("./map-canvas").then((module) => module.MapCanvas), {
  ssr: false,
  loading: () => <div aria-hidden="true" className="area-map-canvas relative overflow-hidden rounded-xl bg-slate-100" />,
});
import { useDeviceLocation } from "./use-device-location";
import { distanceKm, scanRadiiKm, type Bounds, type Point, type RadiusKm, type SearchArea } from "./search";
import type { AreaDraft } from "./discovery-filters";
import type { CatalogVenue, DiscoveryPageData } from "./discovery-contract";
import type { MapPinTuple, MapVenue } from "./providers/contract";
import type { SearchPlace } from "./places";
import { googleMapsPlaceUrl } from "./external-maps";
import { resolveVenuePhoto } from "./venue-media";
import { VenueThumb } from "./venue-photo";
import { useSelectedMapVenue } from "./use-map-pins";

export function publicVenueFocus(venues: readonly MapVenue[], fallback: Point): Bounds | Point {
  if (!venues.length) return fallback;
  const lng = venues.map((v) => v.point.lng), lat = venues.map((v) => v.point.lat);
  const west = Math.min(...lng), east = Math.max(...lng), south = Math.min(...lat), north = Math.max(...lat);
  return { west: west - 0.003, east: east + 0.003, south: south - 0.003, north: north + 0.003 };
}

function pinsFocusBounds(pins: readonly MapPinTuple[], maxSpreadDeg = 8): Bounds | null {
  if (!pins.length) return null;
  let west = Infinity, east = -Infinity, south = Infinity, north = -Infinity;
  for (const [, lng, lat] of pins) {
    if (lng < west) west = lng;
    if (lng > east) east = lng;
    if (lat < south) south = lat;
    if (lat > north) north = lat;
  }
  if (east - west > maxSpreadDeg || north - south > maxSpreadDeg) return null;
  const padLng = Math.max(0.005, (east - west) * 0.12);
  const padLat = Math.max(0.005, (north - south) * 0.12);
  return { west: west - padLng, east: east + padLng, south: south - padLat, north: north + padLat };
}

function isNarrowerThanCountry(viewBounds: Bounds | null, countryBounds: Bounds): viewBounds is Bounds {
  if (!viewBounds) return false;
  const countrySpan = (countryBounds.east - countryBounds.west) * (countryBounds.north - countryBounds.south);
  const viewSpan = Math.max(0, viewBounds.east - viewBounds.west) * Math.max(0, viewBounds.north - viewBounds.south);
  return viewSpan > 0 && viewSpan < countrySpan * 0.65;
}

export function AreaFilter({
  applied,
  appliedLabel,
  hasAppliedArea = false,
  draft,
  onChange,
  onClearArea,
  onApplyBounds,
  onApplyRadius,
  country,
  places,
  preferredCity,
  canGeocode,
  venues,
  catalogVenues,
  mapPins,
  mapPinsLoading,
  databaseMode,
  sports,
  activeSportId,
  onSelectSport,
  selectedVenueId,
  onSelectVenue,
  onFindAtVenue,
  onFindNearVenue,
}: {
  applied: SearchArea;
  appliedLabel: string;
  hasAppliedArea?: boolean;
  draft: AreaDraft | null;
  onChange: (draft: AreaDraft) => void;
  onClearArea?: () => void;
  onApplyBounds?: (bounds: Bounds) => void;
  onApplyRadius?: (point: Point, radiusKm: RadiusKm, label: string) => void;
  country: DiscoveryPageData["country"];
  places?: SearchPlace[];
  preferredCity?: string;
  canGeocode: boolean;
  venues: MapVenue[];
  catalogVenues?: readonly CatalogVenue[];
  mapPins?: readonly MapPinTuple[];
  mapPinsLoading?: boolean;
  databaseMode?: boolean;
  sports?: readonly Sport[];
  activeSportId?: string;
  onSelectSport?: (sportId: string) => void;
  selectedVenueId?: string;
  onSelectVenue?: (id: string) => void;
  onFindAtVenue?: (venue: CatalogVenue) => void;
  onFindNearVenue?: (venue: CatalogVenue) => void;
}) {
  const city = country.anchors.find((anchor) => anchor.label.toLocaleLowerCase("vi") === preferredCity?.toLocaleLowerCase("vi"));
  const fallback = city ?? country.anchors.find((a) => a.id === "ho-chi-minh-city") ?? country.anchors[0];
  const fallbackPoint = fallback?.point ?? {
    lng: (country.bounds.west + country.bounds.east) / 2,
    lat: (country.bounds.south + country.bounds.north) / 2,
  };
  const view: AreaDraft = draft ?? {
    center: applied.mode === "radius" ? applied.center : null,
    radius: applied.mode === "radius" ? applied.radiusKm : 3,
    label: appliedLabel,
  };
  const [localSelected, setLocalSelected] = useState<string | null>(null);
  const [viewportBounds, setViewportBounds] = useState<Bounds | null>(null);
  const [movedViewport, setMovedViewport] = useState(false);

  const activeSelectedId = selectedVenueId ?? localSelected;
  const knownCatalog = useMemo<CatalogVenue[]>(() => {
    const byId = new Map<string, CatalogVenue>();
    for (const v of catalogVenues ?? []) byId.set(v.id, v);
    for (const v of venues) {
      if (!byId.has(v.id)) {
        byId.set(v.id, { ...v, sportIds: v.sportIds ? [...v.sportIds] : [] });
      }
    }
    return [...byId.values()];
  }, [catalogVenues, venues]);

  const { venue: resolvedSelected, loading: loadingSelected } = useSelectedMapVenue(
    activeSelectedId,
    knownCatalog,
    country.bounds,
    Boolean(databaseMode),
  );
  const selectedFromList = venues.find((v) => v.id === activeSelectedId);

  const [focus, setFocus] = useState<Bounds | Point>(() => {
    if (view.center) return view.center;
    if (applied.mode === "bounds" && isNarrowerThanCountry(applied.bounds, country.bounds)) return applied.bounds;
    if (selectedFromList) return selectedFromList.point;
    if (city?.point) return city.point;
    return mapPins ? country.bounds : publicVenueFocus(venues, fallbackPoint);
  });

  useEffect(() => {
    if (selectedFromList) setFocus(selectedFromList.point);
    else if (resolvedSelected && activeSelectedId) setFocus(resolvedSelected.point);
  }, [selectedVenueId]);

  const fitted = useRef(venues.length > 0 || (mapPins?.length ?? 0) > 0);
  const appliedKey = applied.mode === "radius"
    ? `r:${applied.center.lng}:${applied.center.lat}:${applied.radiusKm}`
    : applied.mode === "region"
      ? `reg:${applied.regionId}`
      : `b:${applied.bounds.west.toFixed(3)}:${applied.bounds.south.toFixed(3)}:${applied.bounds.east.toFixed(3)}:${applied.bounds.north.toFixed(3)}`;

  useEffect(() => {
    if (applied.mode === "radius") setFocus(applied.center);
    else if (applied.mode === "bounds" && isNarrowerThanCountry(applied.bounds, country.bounds)) setFocus(applied.bounds);
    setMovedViewport(false);
  }, [appliedKey, country.bounds]);

  // When filtering by a region or search query that narrows mapPins, smoothly zoom to fit!
  useEffect(() => {
    if (applied.mode === "region" && mapPins?.length) {
      const box = pinsFocusBounds(mapPins, 6);
      if (box) setFocus(box);
    }
  }, [applied.mode, appliedKey, mapPins]);

  useEffect(() => {
    if (!city && !fitted.current && !view.center && venues.length && !mapPins) {
      setFocus(publicVenueFocus(venues, fallbackPoint));
      fitted.current = true;
    }
  }, [city, venues, view.center, mapPins, fallbackPoint]);

  const location = useDeviceLocation({
    bounds: country.bounds,
    autoLocate: false,
    onLocated: (device) => setFocus(deviceMapPoint(device)),
  });

  const choose = (point: Point, label: string) => {
    location.cancel();
    setFocus(point);
    onChange({ ...view, center: point, label });
  };

  function handleClearRadius() {
    location.cancel();
    setLocalSelected(null);
    onSelectVenue?.("");
    setMovedViewport(false);
    setFocus(country.bounds);
    if (onClearArea) {
      onClearArea();
    } else {
      onChange({ center: null, radius: view.radius, label: "" });
    }
  }

  // Active spatial scope for the in-map search box so it NEVER returns out-of-radius venues!
  const pickerArea = useMemo<SearchArea | undefined>(() => {
    if (view.center) return { mode: "radius", center: view.center, radiusKm: view.radius };
    if (hasAppliedArea) return applied;
    return undefined;
  }, [view.center, view.radius, hasAppliedArea, applied]);

  // Live accurate radius filtering on all loaded mapPins (instant, zero flicker!)
  const visibleMapPins = useMemo(() => {
    if (!mapPins) return undefined;
    if (!view.center) return mapPins;
    const center = view.center;
    const radius = view.radius;
    return mapPins.filter(([, lng, lat]) => distanceKm(center, { lng, lat }) <= radius);
  }, [mapPins, view.center, view.radius]);

  const displayPinCount = visibleMapPins ? visibleMapPins.length : venues.length;
  const hasRadiusOrArea = Boolean(view.center || hasAppliedArea);
  const canFilterViewport = Boolean(
    onApplyBounds &&
      movedViewport &&
      !view.center &&
      isNarrowerThanCountry(viewportBounds, country.bounds),
  );
  const sportNames = useMemo(() => new Map((sports ?? []).map((s) => [s.id, s.name.vi])), [sports]);
  const appliedBoundsBox = applied.mode === "bounds" && isNarrowerThanCountry(applied.bounds, country.bounds) ? applied.bounds : null;
  const resolvedPhoto = resolvedSelected ? resolveVenuePhoto(resolvedSelected) : null;

  return (
    <section aria-label={copy.areaTitle} className="area-editor grid min-w-0 gap-3">
      {sports && sports.length > 0 && onSelectSport && (
        <div className="sm-map-sport-strip" role="group" aria-label={copy.mapSportFilter}>
          <button
            type="button"
            className="sm-map-sport-pill"
            aria-pressed={!activeSportId}
            onClick={() => onSelectSport("")}
          >
            <LayoutGrid size={13} aria-hidden="true" />
            {redesignVi.discover.allSports}
          </button>
          {sports.map((sport) => (
            <button
              type="button"
              key={sport.id}
              className="sm-map-sport-pill"
              aria-pressed={activeSportId === sport.id}
              onClick={() => onSelectSport(sport.id)}
            >
              <SportIcon sportId={sport.id} fallback={sport.icon} size={13} />
              {sport.name.vi}
            </button>
          ))}
        </div>
      )}

      <PlacePicker
        places={places}
        canGeocode={canGeocode}
        area={pickerArea}
        sportId={activeSportId || undefined}
        onClearRadius={hasRadiusOrArea ? handleClearRadius : undefined}
        labels={{ ...vi, placeHelp: copy.areaSearchHelp, placeEmpty: copy.areaEmpty }}
        onSelect={(place) => choose(place.point, place.label)}
        onSelectVenue={(place) => {
          const vid = place.id.slice("venue:".length);
          if (view.center) {
            setFocus(place.point);
            setLocalSelected(vid);
            onSelectVenue?.(vid);
          } else {
            setLocalSelected(vid);
            onSelectVenue?.(vid);
            choose(place.point, place.label.split(" · ")[0] || place.label);
          }
        }}
      />

      <div className="relative area-map-region">
        <div className="sm-map-hud">
          <span className="sm-map-count-pill" role="status">
            {mapPinsLoading
              ? copy.mapLoadingPins
              : view.center
                ? discoveryVi.mapPinsInRadius(displayPinCount, view.radius)
                : discoveryVi.mapPinsCount(displayPinCount)}
          </span>
          {hasRadiusOrArea && (
            <button
              type="button"
              className="sm-map-clear-radius"
              onClick={handleClearRadius}
            >
              <RotateCcw size={13} aria-hidden="true" />
              {copy.clearRadius}
            </button>
          )}
          {canFilterViewport && viewportBounds && onApplyBounds && (
            <button
              type="button"
              className="sm-map-viewport-btn"
              onClick={() => {
                setMovedViewport(false);
                onApplyBounds(viewportBounds);
              }}
            >
              <ScanSearch size={14} aria-hidden="true" />
              {copy.filterMapViewport}
            </button>
          )}
        </div>

        <MapCanvas
          className="area-map-canvas relative overflow-hidden rounded-xl bg-slate-100"
          state={{
            focus,
            fitPadding: { top: 48, bottom: 80, left: 32, right: 64 },
            deviceLocation: location.device,
            countryBounds: country.bounds,
            pin: view.center,
            areaBounds: view.center ? null : appliedBoundsBox,
            radiusKm: view.radius,
            canPin: true,
            venues,
            mapPins: visibleMapPins,
            selectedVenueId: activeSelectedId,
            venueButtonLabel: (venue) => venue.name,
          }}
          events={{
            onPin: (point) => choose(point, aaVi.selectedPoint),
            onBounds: (bounds) => {
              setViewportBounds(bounds);
            },
            onVenue: (id) => {
              setLocalSelected(id);
              onSelectVenue?.(id);
            },
            onInteract: () => {
              location.cancel();
              setMovedViewport(true);
            },
          }}
          labels={vi}
        />
        <MapLocationControls
          location={location}
          onSearch={() => {
            if (!location.device) return;
            const coarsened = deviceSearchCenter(location.device).point;
            if (onApplyRadius) {
              setFocus(coarsened);
              onApplyRadius(coarsened, view.radius, copy.nearDevice);
            } else {
              choose(coarsened, copy.nearDevice);
            }
          }}
        />
      </div>

      <MapLocationLegend compact />

      {loadingSelected && (
        <div className="rounded-xl border border-slate-200 bg-white p-3 text-sm text-slate-600" role="status">
          {copy.mapLoadingVenue}
        </div>
      )}

      {resolvedSelected && resolvedPhoto && (
        <div className="sm-map-venue-preview">
          <div className="sm-map-venue-preview-head">
            <VenueThumb
              src={resolvedPhoto.src}
              sportId={resolvedPhoto.primarySport}
              alt={discoveryVi.venuePhotoAlt(resolvedSelected.name)}
              className="sm-map-venue-thumb"
            />
            <div className="min-w-0 flex-1">
              <div className="flex items-start justify-between gap-2">
                <strong className="line-clamp-2 text-sm font-bold text-slate-900">{resolvedSelected.name}</strong>
                <button
                  type="button"
                  className="shrink-0 rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                  aria-label={copy.remove}
                  onClick={() => {
                    setLocalSelected(null);
                    onSelectVenue?.("");
                  }}
                >
                  <X size={15} aria-hidden="true" />
                </button>
              </div>
              <p className="mt-0.5 flex items-start gap-1 text-xs text-slate-600">
                <MapPin size={13} aria-hidden="true" className="mt-0.5 shrink-0 text-emerald-700" />
                <span className="min-w-0 break-words">
                  {resolvedSelected.area || resolvedSelected.city}
                  {resolvedSelected.area && resolvedSelected.city && resolvedSelected.area !== resolvedSelected.city
                    ? ` · ${resolvedSelected.city}`
                    : ""}
                </span>
              </p>
              {resolvedSelected.sportIds.length > 0 && (
                <div className="mt-1.5 flex flex-wrap gap-1">
                  {resolvedSelected.sportIds.map((sid) => (
                    <span key={sid} className="rounded-full bg-emerald-50 px-2 py-0.5 text-[11px] font-semibold text-emerald-800">
                      {sportNames.get(sid) ?? sid}
                    </span>
                  ))}
                </div>
              )}
            </div>
          </div>
          <div className="mt-2.5 flex flex-wrap gap-2">
            {onFindAtVenue && (
              <button type="button" className="primary-button text-xs" onClick={() => onFindAtVenue(resolvedSelected)}>
                {discoveryVi.gamesAtVenue}
              </button>
            )}
            <a
              href={googleMapsPlaceUrl({
                point: resolvedSelected.point,
                name: resolvedSelected.name,
                area: resolvedSelected.area,
                city: resolvedSelected.city,
                googleMapsCid: resolvedSelected.googleMapsCid,
                kind: resolvedSelected.kind,
              })}
              target="_blank"
              rel="noopener noreferrer"
              className="filter-button inline-flex items-center gap-1 text-xs"
            >
              <Navigation size={13} aria-hidden="true" className="text-emerald-700" />
              {discoveryVi.openGoogleMaps}
            </a>
            {onFindNearVenue && (
              <button type="button" className="filter-button text-xs" onClick={() => onFindNearVenue(resolvedSelected)}>
                {v3.searchAroundVenue}
              </button>
            )}
          </div>
        </div>
      )}

      <div className="area-draft-controls">
        <div role="group" aria-label={aaVi.radius} className="flex flex-wrap items-center gap-2">
          {scanRadiiKm.map((radius) => (
            <button
              type="button"
              className="radius-option"
              key={radius}
              aria-pressed={view.radius === radius}
              onClick={() => onChange({ ...view, radius })}
            >
              {radius} km
            </button>
          ))}
          {hasRadiusOrArea && (
            <button
              type="button"
              className="sm-radius-clear-btn"
              onClick={handleClearRadius}
            >
              <X size={14} aria-hidden="true" />
              {copy.clearRadius}
            </button>
          )}
        </div>
        <p role="status" className="text-sm">
          {view.center
            ? view.label || aaVi.selectedPoint
            : applied.mode === "region"
              ? `${appliedLabel} · ${v3.radiusReplaces}`
              : aaVi.areaFirst}
        </p>
      </div>
    </section>
  );
}
