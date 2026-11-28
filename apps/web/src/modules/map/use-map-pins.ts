"use client";

import { useEffect, useMemo, useState } from "react";
import type { CatalogVenue, VenueDiscoveryResponse } from "./discovery-contract";
import type { VenueDiscoveryInput } from "./discovery-input";
import type { MapPinsResponse, MapPinTuple } from "./providers/contract";
import type { Bounds } from "./search";

const pinCache = new Map<string, MapPinsResponse>();
const venueDetailCache = new Map<string, CatalogVenue>();

function rememberPins(key: string, value: MapPinsResponse) {
  pinCache.delete(key);
  pinCache.set(key, value);
  while (pinCache.size > 16) pinCache.delete(pinCache.keys().next().value!);
}

/**
 * Fetches ALL matching public catalog venue pins for the interactive map (up to 16,000),
 * keeping an in-memory LRU cache so toggling sports or radius circles is instantaneous.
 */
export function useMapPins(input: VenueDiscoveryInput | null, enabled: boolean) {
  const scope = useMemo(() => (enabled && input ? JSON.stringify(input) : null), [enabled, input]);
  const [state, setState] = useState<{ scope: string; data: MapPinsResponse } | null>(() => {
    if (!scope) return null;
    const hit = pinCache.get(scope);
    return hit ? { scope, data: hit } : null;
  });

  useEffect(() => {
    if (!scope || !input) return;
    const hit = pinCache.get(scope);
    if (hit) {
      setState({ scope, data: hit });
      return;
    }
    const controller = new AbortController();
    void fetch("/api/discovery/map-venues", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: scope,
      cache: "no-store",
      signal: controller.signal,
    })
      .then(async (res) => {
        if (!res.ok) return;
        const data = (await res.json()) as MapPinsResponse;
        if (controller.signal.aborted || !Array.isArray(data?.pins)) return;
        rememberPins(scope, data);
        setState({ scope, data });
      })
      .catch(() => {});
    return () => controller.abort();
  }, [scope, input]);

  const active = scope !== null && state?.scope === scope;
  const pins: readonly MapPinTuple[] | undefined = active
    ? state.data.pins
    : state?.data.pins;
  return {
    pins,
    total: active ? state.data.total : (state?.data.total ?? 0),
    loading: scope !== null && !active,
  };
}

/** Resolves full details (name, area, photoUrl, googleMapsCid, sportIds) when clicking any map pin. */
export function useSelectedMapVenue(
  venueId: string | null | undefined,
  knownVenues: readonly CatalogVenue[],
  countryBounds: Bounds,
  enabled: boolean,
) {
  const known = useMemo(
    () => (venueId ? knownVenues.find((v) => v.id === venueId) ?? venueDetailCache.get(venueId) ?? null : null),
    [venueId, knownVenues],
  );
  const [fetched, setFetched] = useState<{ id: string; venue: CatalogVenue } | null>(null);
  const [loadingId, setLoadingId] = useState<string | null>(null);

  useEffect(() => {
    if (!enabled || !venueId || known) return;
    const controller = new AbortController();
    setLoadingId(venueId);
    void fetch("/api/discovery/venues", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ venueId, area: { mode: "bounds", bounds: countryBounds } }),
      cache: "no-store",
      signal: controller.signal,
    })
      .then(async (res) => {
        if (!res.ok) return;
        const data = (await res.json()) as VenueDiscoveryResponse;
        const match = data.results?.[0]?.venue;
        if (controller.signal.aborted || !match) return;
        venueDetailCache.set(match.id, match);
        setFetched({ id: venueId, venue: match });
      })
      .catch(() => {})
      .finally(() => {
        if (!controller.signal.aborted) setLoadingId((cur) => (cur === venueId ? null : cur));
      });
    return () => controller.abort();
  }, [enabled, venueId, known, countryBounds]);

  const venue = known ?? (venueId && fetched?.id === venueId ? fetched.venue : null);
  return { venue, loading: Boolean(venueId && !venue && loadingId === venueId) };
}
