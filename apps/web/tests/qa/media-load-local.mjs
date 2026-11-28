import assert from "node:assert/strict";
import { performance } from "node:perf_hooks";

export const mediaLoadEnabled = process.env.SPORTMAP_MEDIA_LOAD === "1";

// This runner is called only by the isolated, loopback media QA fixture.
export async function probeMediaReads(label, request, endpoint) {
  if (!mediaLoadEnabled) return;
  for (const concurrency of [1, 5, 10]) {
    const samples = [];
    let bytes;
    for (let round = 0; round < 5; round++) {
      await Promise.all(Array.from({ length: concurrency }, async () => {
        const start = performance.now();
        const response = await request.get(endpoint, { timeout: 10_000 });
        assert.equal(response.status(), 200, label);
        const body = await response.body();
        samples.push(performance.now() - start);
        bytes ??= body.length;
        assert.equal(body.length, bytes, label);
        await response.dispose();
      }));
    }
    samples.sort((a, b) => a - b);
    const percentile = (p) => Math.round(samples[Math.ceil(p * samples.length) - 1]);
    console.log(JSON.stringify({
      probe: "media-read", label, concurrency, samples: samples.length,
      bytes, p50_ms: percentile(0.50), p95_ms: percentile(0.95),
    }));
  }
}
