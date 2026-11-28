import { isPngContentType, readPngBody } from "./png-body.ts";

// Called only with a fresh processor response. Private caches must revalidate
// every read, so revocation, blocking and deleted media take effect immediately.
export async function revalidatedImage(request: Request, authorized: Response, byteLimit: number) {
  if (request.method !== "GET" || authorized.status !== 200 || !isPngContentType(authorized.headers) || !authorized.body) {
    return null;
  }
  const body = await readPngBody(authorized.body, byteLimit);
  const digest = new Uint8Array(await crypto.subtle.digest("SHA-256", body));
  const etag = '"' + Array.from(digest, byte => byte.toString(16).padStart(2, "0")).join("") + '"';
  const headers = { "Cache-Control": "private, no-cache, max-age=0, must-revalidate", "Vary": "Cookie", "ETag": etag,
    "Content-Type": "image/png", "X-Content-Type-Options": "nosniff" };
  const matches = request.headers.get("if-none-match")?.split(",").some(value => value.trim().replace(/^W\//, "") === etag || value.trim() === "*");
  return new Response(matches ? null : body, { status: matches ? 304 : 200, headers });
}
