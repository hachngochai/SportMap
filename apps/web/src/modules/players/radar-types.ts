export type RadarSnapshot = {
  eligible: boolean;
  sport: string | null;
  expiresAt: number | null;
};

export type RadarAction =
  | { status: "updated" }
  | { status: "scan"; hasGroup: boolean; expiresAt: number }
  | { status: "failed" | "scanLimited" };

export type RadarState = { snapshot: RadarSnapshot | null; outcome: RadarAction | null };

export function nextRadarRefresh(now: number, expiresAt: number | null, scanExpiresAt: number | null) {
  const remaining = (expiresAt ?? 0) - now;
  if (remaining <= 0) return null;
  const nextMinute = remaining % 60_000 || 60_000;
  const scanRemaining = (scanExpiresAt ?? 0) - now;
  return Math.max(1, Math.min(nextMinute, scanRemaining > 0 ? scanRemaining : nextMinute));
}
