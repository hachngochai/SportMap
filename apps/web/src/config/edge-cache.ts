// Short-lived isolate cache for strictly public, non-user data (country flags,
// catalog, capabilities). It only runs on Cloudflare Workers, where every request
// otherwise pays the Hyperdrive/Supabase round trip and CPU again. Local Node and
// tests always call the loader. Only resolved values are stored: sharing an
// in-flight promise between requests is unsafe in Workers (I/O is request-scoped).
type Entry = { at: number; value: unknown };

const entries = new Map<string, Entry>();
const maxEntries = 16;

export function edgePublicCache<T>(
  key: string, loader: () => Promise<T>, options: { ttlMs?: number; enabled?: boolean } = {},
): Promise<T> {
  const enabled = options.enabled ?? (typeof process !== "undefined" && process.env.SPORTMAP_RUNTIME === "cloudflare");
  if (!enabled) return loader();
  const ttl = options.ttlMs ?? 30_000;
  const hit = entries.get(key);
  if (hit && Date.now() - hit.at < ttl) return Promise.resolve(hit.value as T);
  return loader().then(value => {
    entries.delete(key);
    entries.set(key, { at: Date.now(), value });
    while (entries.size > maxEntries) entries.delete(entries.keys().next().value!);
    return value;
  });
}

export function clearEdgePublicCache() {
  entries.clear();
}
