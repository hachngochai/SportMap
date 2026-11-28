import type { Bounds, Point } from "../map/search";

// Versioned, fixed grid. Never change v1's resolution after profiles have been saved.
export const playAreaGrid = { version: "v1", cellsPerDegree: 50 } as const;
const scale = playAreaGrid.cellsPerDegree;
export const playerResultsTtlMs = 20_000;

export function playCell(point: Point): string | null {
  if (!Number.isFinite(point.lng) || !Number.isFinite(point.lat) || point.lng < -180 || point.lng >= 180 || point.lat < -85 || point.lat >= 85) return null;
  return `v1:${Math.floor((point.lng + 180) * scale)}:${Math.floor((point.lat + 85) * scale)}`;
}

export function playCellBounds(cell: string | null | undefined): Bounds | null {
  const parts = cell?.match(/^v1:(0|[1-9]\d{0,4}):(0|[1-9]\d{0,3})$/);
  if (!parts) return null;
  const x = Number(parts[1]), y = Number(parts[2]);
  if (x >= 18000 || y >= 8500) return null;
  return { west: x / scale - 180, east: (x + 1) / scale - 180, south: y / scale - 85, north: (y + 1) / scale - 85 };
}

export function playCellCenter(cell: string | null | undefined): Point | null {
  const bounds = playCellBounds(cell);
  return bounds ? { lng: (bounds.west + bounds.east) / 2, lat: (bounds.south + bounds.north) / 2 } : null;
}

export function coarsePlayPoint(point: Point): Point | null {
  return playCellCenter(playCell(point));
}
