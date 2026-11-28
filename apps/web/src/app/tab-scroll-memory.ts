// UI-only memory for this running app. Never persist search pins or locations.
const positions = new Map<string, number>();
export const sectionSelections = new Map<string, string>();
let requested: { path: string; y: number } | null = null;
export const tabRouteKey = (pathname: string, query: string) => pathname + (query ? "?" + query : "");
export function rememberTabScroll(current: string, target: string) {
  positions.set(current, window.scrollY);
  window.dispatchEvent(new Event("sportmap:leave-tab"));
  requested = { path: target, y: positions.get(target) ?? 0 };
}
export function takeTabScroll(path: string) {
  if (requested?.path !== path) return null;
  const y = requested.y;
  requested = null;
  return y;
}
