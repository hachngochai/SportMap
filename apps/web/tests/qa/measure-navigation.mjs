import assert from "node:assert/strict";
import { chromium, devices } from "@playwright/test";

const targets = process.argv.slice(2).map((value) => new URL(value));
assert.equal(targets.length, 2, "Pass baseline and candidate localhost origins");
assert.ok(targets.every((url) => url.protocol === "http:" && url.hostname === "127.0.0.1" && url.pathname === "/"
  && !url.username && !url.password && !url.search && !url.hash), "Only isolated loopback origins are supported");

const profiles = [
  { name: "desktop", device: "Desktop Chrome", latency: 0, down: -1, up: -1, cpu: 1 },
  { name: "mobile-throttled", device: "Pixel 7", latency: 90, down: 200_000, up: 93_750, cpu: 4 },
];
const samples = 7;
const browser = await chromium.launch();

async function measure(origin, profile) {
  const context = await browser.newContext({ ...devices[profile.device], reducedMotion: "reduce" });
  try {
    const page = await context.newPage();
    const cdp = await context.newCDPSession(page);
    await cdp.send("Network.enable");
    await cdp.send("Network.setCacheDisabled", { cacheDisabled: true });
    await cdp.send("Network.emulateNetworkConditions", {
      offline: false, latency: profile.latency, downloadThroughput: profile.down, uploadThroughput: profile.up,
    });
    await cdp.send("Emulation.setCPUThrottlingRate", { rate: profile.cpu });
    await page.addInitScript(() => {
      window.vitals = { lcp: 0, cls: 0 };
      new PerformanceObserver((list) => {
        window.vitals.lcp = list.getEntries().at(-1)?.startTime ?? window.vitals.lcp;
      }).observe({ type: "largest-contentful-paint", buffered: true });
      let windowStart = 0;
      let previous = 0;
      let windowScore = 0;
      new PerformanceObserver((list) => {
        for (const entry of list.getEntries()) {
          if (entry.hadRecentInput) continue;
          if (entry.startTime - previous >= 1000 || entry.startTime - windowStart >= 5000) {
            windowStart = entry.startTime;
            windowScore = 0;
          }
          windowScore += entry.value;
          previous = entry.startTime;
          window.vitals.cls = Math.max(window.vitals.cls, windowScore);
        }
      }).observe({ type: "layout-shift", buffered: true });
    });
    const home = page.getByRole("heading", { name: "Tìm kèo quanh nơi bạn muốn chơi" });
    await page.goto(origin);
    await home.waitFor();
    await page.evaluate(() => document.fonts.ready.then(() => new Promise((resolve) => {
      requestAnimationFrame(() => requestAnimationFrame(resolve));
    })));
    await page.waitForFunction(() => window.vitals.lcp > 0);
    const vitals = await page.evaluate(() => ({
      ...window.vitals,
      jsKiB: performance.getEntriesByType("resource")
        .filter((entry) => entry.name.includes("/_next/static/chunks/") && new URL(entry.name).pathname.endsWith(".js"))
        .reduce((sum, entry) => sum + entry.decodedBodySize, 0) / 1024,
    }));
    assert.equal(await page.locator("canvas.maplibregl-canvas").count(), 0, "List-only navigation loaded a map");
    await page.goto(origin + "/settings");
    await page.getByRole("heading", { name: "Cài đặt" }).waitFor();
    await page.evaluate(() => document.addEventListener("click", () => {
      window.settingsNavStart = performance.timeOrigin + performance.now();
      // Session storage here only belongs to this isolated benchmark context.
      sessionStorage.setItem("qa-nav-start", String(window.settingsNavStart));
    }, { capture: true, once: true }));
    await page.getByRole("link", { name: "SportMap · Tìm kèo thể thao", exact: true }).click();
    await home.waitFor();
    const navigationMs = await page.evaluate(() =>
      performance.timeOrigin + performance.now() - Number(sessionStorage.getItem("qa-nav-start")));
    assert.ok(navigationMs > 0 && navigationMs < 30_000);
    return { ...vitals, navigationMs };
  } finally {
    await context.close();
  }
}

function summarize(values) {
  const sorted = [...values].sort((a, b) => a - b);
  return {
    p50: Number(sorted[Math.ceil(values.length * 0.5) - 1].toFixed(3)),
    p75: Number(sorted[Math.ceil(values.length * 0.75) - 1].toFixed(3)),
  };
}

try {
  for (const profile of profiles) {
    const results = [[], []];
    for (let index = 0; index < samples; index++) {
      for (const target of (index % 2 === 0 ? [0, 1] : [1, 0])) {
        results[target].push(await measure(targets[target].origin, profile));
      }
    }
    const summaries = results.map((runs) => Object.fromEntries(
      Object.keys(runs[0]).map((metric) => [metric, summarize(runs.map((run) => run[metric]))]),
    ));
    console.log(JSON.stringify({ profile, samples, chromium: browser.version(), baseline: summaries[0], candidate: summaries[1] }));
  }
} finally {
  await browser.close();
}
