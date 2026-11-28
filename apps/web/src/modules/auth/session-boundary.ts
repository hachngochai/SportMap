export const sessionBoundaryCookie = "sportmap-session-boundary";

export function parseSessionBoundary(value: string | undefined): string | null {
  return value && /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/.test(value) ? value : null;
}
