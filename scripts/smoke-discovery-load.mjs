import { parseArgs } from "node:util";

const loopback = new Set(["localhost", "127.0.0.1", "[::1]"]);
const probes = {
  radius: {
    path: "/api/discovery/games",
    body: { area: { mode: "radius", center: { lng: 106.6700708, lat: 10.8002755 }, radiusKm: 3 }, sportId: "badminton" },
    valid: data => Array.isArray(data?.results) && data.results.length <= 50 && typeof data.hasMore === "boolean",
  },
  bounds: {
    path: "/api/discovery/games",
    body: { area: { mode: "bounds", bounds: { west: 101.8, south: 7.8, east: 116, north: 23.5 } } },
    valid: data => Array.isArray(data?.results) && data.results.length <= 50 && typeof data.hasMore === "boolean",
  },
  places: {
    path: "/api/discovery/places",
    body: "Hoàng Văn Thụ",
    valid: data => Array.isArray(data?.places) && data.places.length <= 8,
  },
};

function integer(value, min, max) {
  const parsed = Number(value);
  if (!Number.isInteger(parsed) || parsed < min || parsed > max) throw new Error("Invalid load setting.");
  return parsed;
}

async function request(origin, probe) {
  const started = performance.now();
  try {
    const response = await fetch(new URL(probe.path, origin), {
      method: "POST",
      redirect: "manual",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(probe.body),
      signal: AbortSignal.timeout(5000),
    });
    if (response.status !== 200) {
      await response.body?.cancel();
      return { failure: String(response.status) };
    }
    if (!probe.valid(await response.json())) return { failure: "invalid_payload" };
    return { elapsed: performance.now() - started };
  } catch {
    return { failure: "request_error" };
  }
}

function summarize(samples) {
  const durations = samples.flatMap(sample => sample.elapsed === undefined ? [] : [sample.elapsed]).sort((a, b) => a - b);
  const percentile = p => durations.length ? Math.round(durations[Math.ceil(durations.length * p) - 1]) : null;
  const failures = {};
  for (const { failure } of samples) {
    if (failure) failures[failure] = (failures[failure] ?? 0) + 1;
  }
  return { requests: samples.length, failed: samples.length - durations.length, failures,
    p50_ms: percentile(0.5), p95_ms: percentile(0.95), max_ms: percentile(1) };
}

async function main() {
  const { values } = parseArgs({ options: {
    origin: { type: "string", default: "http://127.0.0.1:3100" },
    requests: { type: "string", default: "160" },
    concurrency: { type: "string", default: "8" },
    mix: { type: "boolean", default: false },
  } });
  const origin = new URL(values.origin);
  if (!loopback.has(origin.hostname) || !["http:", "https:"].includes(origin.protocol)
    || origin.username || origin.password || origin.pathname !== "/" || origin.search || origin.hash) {
    throw new Error("Expected a loopback origin.");
  }
  const count = integer(values.requests, 1, 2000);
  const concurrency = integer(values.concurrency, 1, Math.min(count, 32));
  const selected = values.mix ? Object.keys(probes) : ["radius", "bounds"];
  const warmup = await Promise.all(selected.map(name => request(origin, probes[name])));
  if (warmup.some(sample => sample.failure)) {
    console.log(JSON.stringify({ phase: "warmup", ...summarize(warmup) }));
    process.exitCode = 1;
    return;
  }

  const samples = [];
  let next = 0;
  await Promise.all(Array.from({ length: concurrency }, async () => {
    while (next < count) {
      const name = selected[next++ % selected.length];
      samples.push({ name, ...await request(origin, probes[name]) });
    }
  }));
  const result = summarize(samples);
  console.log(JSON.stringify({ ...result, concurrency,
    by_probe: Object.fromEntries(selected.map(name => [name, summarize(samples.filter(sample => sample.name === name))])),
  }));
  if (result.failed) process.exitCode = 1;
}

main().catch(() => {
  console.error("Usage: pnpm smoke:discovery [--origin http://127.0.0.1:3100] [--requests 1..2000] [--concurrency 1..32] [--mix]");
  process.exitCode = 1;
});
