import type { SessionLocationKind } from "../games/session-location";
import type { Point } from "./search";

export type GoogleMapsTarget = {
  point: Point;
  name?: string | null;
  area?: string | null;
  city?: string | null;
  googleMapsCid?: string | null;
  /** Raw meeting pins without a business listing stay coordinate-pinned so accuracy is preserved. */
  kind?: SessionLocationKind | null;
};

const VALID_CID = /^[1-9][0-9]{0,20}$/;

function formatCoords(point: Point): string {
  const lat = Number.isFinite(point.lat) ? point.lat.toFixed(6) : "0";
  const lng = Number.isFinite(point.lng) ? point.lng.toFixed(6) : "0";
  return `${lat},${lng}`;
}

function normalizeFold(value: string): string {
  return value.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/đ/g, "d").trim();
}

function buildPlaceQuery(target: GoogleMapsTarget): string | null {
  if (target.kind === "meeting") return null;
  const rawName = target.name?.trim();
  if (!rawName || rawName.length < 2) return null;

  const parts: string[] = [rawName];
  const seen = [normalizeFold(rawName)];

  for (const extra of [target.area, target.city]) {
    const clean = extra?.trim();
    if (!clean) continue;
    const folded = normalizeFold(clean);
    if (!folded || seen.some((prev) => prev.includes(folded) || folded.includes(prev))) continue;
    parts.push(clean);
    seen.push(folded);
  }

  return parts.join(", ");
}

/**
 * Official Google Maps Universal Cross-Platform URLs.
 * - Prefers exact Google Maps Place CID (`?cid=...`) so Android/iOS Google Maps app & Desktop
 *   open the real place card directly (name, photos, reviews, hours).
 * - Falls back to named place search (`Name, Area, City`) so Google Maps resolves the real venue
 *   instead of dropping a bare coordinate pin; raw coordinates are reserved for unnamed meeting pins.
 */
export function googleMapsPlaceUrl(target: GoogleMapsTarget | Point): string {
  if ("lat" in target && "lng" in target) {
    return `https://www.google.com/maps/search/?api=1&query=${formatCoords(target)}`;
  }
  const cid = target.googleMapsCid?.trim();
  if (cid && VALID_CID.test(cid)) {
    return `https://www.google.com/maps?cid=${cid}`;
  }
  const placeQuery = buildPlaceQuery(target);
  if (placeQuery) {
    return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(placeQuery)}`;
  }
  return `https://www.google.com/maps/search/?api=1&query=${formatCoords(target.point)}`;
}

export function googleMapsDirectionsUrl(target: GoogleMapsTarget | Point): string {
  if ("lat" in target && "lng" in target) {
    return `https://www.google.com/maps/dir/?api=1&destination=${formatCoords(target)}`;
  }
  const placeQuery = buildPlaceQuery(target);
  if (placeQuery) {
    return `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(placeQuery)}`;
  }
  return `https://www.google.com/maps/dir/?api=1&destination=${formatCoords(target.point)}`;
}
