// Dependency-free reader for the @supabase/ssr session cookie. It never verifies a
// signature: callers use it only to skip a redundant refresh when the stored access
// token is clearly still valid. Pages, RPCs and Edge Functions still authenticate
// the token against Supabase. Safe to import from the Cloudflare Worker and Node.
const cookieName = "sportmap-auth";

type CookieLike = { name: string; value?: string | undefined };

function decodeBase64Url(value: string) {
  const normal = value.replace(/-/g, "+").replace(/_/g, "/");
  const binary = atob(normal + "=".repeat((4 - normal.length % 4) % 4));
  const bytes = new Uint8Array(binary.length);
  for (let index = 0; index < binary.length; index++) bytes[index] = binary.charCodeAt(index);
  return new TextDecoder("utf-8", { fatal: true }).decode(bytes);
}

function safeDecode(value: string) {
  try { return decodeURIComponent(value); } catch { return value; }
}

export function parseRequestCookies(header: string | null): { name: string; value: string }[] {
  if (!header) return [];
  const cookies: { name: string; value: string }[] = [];
  for (const part of header.split(";")) {
    const separator = part.indexOf("=");
    if (separator < 1) continue;
    const name = part.slice(0, separator).trim();
    let value = part.slice(separator + 1).trim();
    if (value.startsWith('"') && value.endsWith('"') && value.length > 1) value = value.slice(1, -1);
    if (name) cookies.push({ name, value: safeDecode(value) });
  }
  return cookies;
}

function storedValue(cookies: readonly CookieLike[]) {
  let whole: string | undefined;
  const parts: [number, string][] = [];
  for (const { name, value } of cookies) {
    if (typeof value !== "string") continue;
    if (name === cookieName) whole = value;
    else if (name.startsWith(cookieName + ".")) {
      const index = Number(name.slice(cookieName.length + 1));
      if (Number.isInteger(index) && index >= 0) parts.push([index, value]);
    }
  }
  if (whole !== undefined) return whole;
  if (!parts.length) return null;
  parts.sort((a, b) => a[0] - b[0]);
  if (!parts.every(([index], position) => index === position)) return null;
  return parts.map(([, value]) => value).join("");
}

function jwtExpiry(token: string) {
  const segments = token.split(".");
  if (segments.length !== 3 || !segments.every(Boolean)) return null;
  try {
    const exp = (JSON.parse(decodeBase64Url(segments[1])) as { exp?: unknown }).exp;
    return typeof exp === "number" && Number.isFinite(exp) ? exp : null;
  } catch { return null; }
}

export function readFreshAccessToken(
  cookies: readonly CookieLike[], marginSeconds = 90, nowSeconds = Math.floor(Date.now() / 1000),
): string | null {
  const raw = storedValue(cookies);
  if (!raw) return null;
  let session: { access_token?: unknown; expires_at?: unknown };
  try {
    session = JSON.parse(raw.startsWith("base64-") ? decodeBase64Url(raw.slice(7)) : raw);
  } catch { return null; }
  if (!session || typeof session !== "object" || typeof session.access_token !== "string") return null;
  const exp = jwtExpiry(session.access_token);
  if (exp === null) return null;
  const expiry = typeof session.expires_at === "number" && Number.isFinite(session.expires_at)
    ? Math.min(exp, session.expires_at) : exp;
  return expiry > nowSeconds + marginSeconds ? session.access_token : null;
}
