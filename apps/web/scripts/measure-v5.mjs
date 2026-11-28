import { mkdir, readFile, writeFile } from "node:fs/promises";
import { execFileSync } from "node:child_process";
import { chromium, devices, expect } from "@playwright/test";
import { participationVi } from "../src/i18n/participation-vi.ts";
import { productVi } from "../src/i18n/product-vi.ts";

const label = process.argv[2];
if (!["baseline", "candidate"].includes(label)) throw new Error("Pass baseline or candidate");
const ready = JSON.parse(await readFile(new URL("../../../.local/qa/ux-v3/review-ready.json", import.meta.url), "utf8"));
if (!ready.synthetic || ready.hosted || new URL(ready.origin).hostname !== "127.0.0.1") {
  throw new Error("Use a disposable loopback fixture");
}

const trace = process.env.SPORTMAP_V5_TRACE === "1";
const edits = process.env.SPORTMAP_V5_MEASURE_EDITS === "1";
const writes = process.env.SPORTMAP_V5_MEASURE_WRITES === "1" || edits;
const collectRequests = trace || writes;
const suffix = (edits ? "-edits" : writes ? "-writes" : "-frames") + (trace ? "-trace/" : "/");
const output = new URL(label + suffix, new URL("../../../.local/qa/v5/", import.meta.url));
await mkdir(output, { recursive: true });
const browser = await chromium.launch();
const profiles = [
  { name: "desktop", context: { viewport: { width: 1440, height: 844 } }, latency: 0, bytesPerSecond: -1, cpu: 1 },
  { name: "mobile", context: { ...devices["Pixel 7"], viewport: { width: 390, height: 844 } }, latency: 90, bytesPerSecond: 200000, cpu: 4 },
];
const rows = [];
const samples = trace ? 8 : 30;
const receipt = {
  label,
  head: execFileSync("git", ["rev-parse", "HEAD"], { encoding: "utf8" }).trim(),
  buildId: (await readFile(new URL("../.next/BUILD_ID", import.meta.url), "utf8")).trim(),
  runtime: "Next production, synthetic Auth and PGlite/PostGIS, loopback",
  method: "Pointer start to DOM readiness and the following rendered-frame opportunity. Includes the Playwright readiness sample for comparison.",
  workflow: edits ? "Repeat kickoff edits on one confirmed football session per profile and verify each reconfirmation"
    : writes ? "Create a catalog football session, request a seat and approve from Activity" : "Discovery, detail, Back, Finder and map controls",
  chromium: browser.version(),
  samples,
  profiles,
  rows,
};

async function mark(page, readiness, action, usable) {
  const routeRequests = [];
  const collect = request => {
    const url = new URL(request.url());
    const sameOrigin = url.origin === ready.origin;
    const serverAction = request.headers()["next-action"] !== undefined;
    if (sameOrigin && !url.searchParams.has("_rsc") && !url.pathname.startsWith("/api/")
      && request.resourceType() !== "document" && !serverAction) return;
    if (!sameOrigin && !url.hostname.endsWith(".openfreemap.org")) return;
    const timing = request.timing();
    routeRequests.push({
      path: sameOrigin ? url.pathname : url.hostname,
      kind: !sameOrigin ? "map-provider" : serverAction ? "server-action" : url.searchParams.has("_rsc") ? "rsc" : request.resourceType(),
      prefetch: request.headers()["next-router-prefetch"] !== undefined,
      startedAt: timing.startTime,
      firstByteMs: timing.responseStart,
      completeMs: timing.responseEnd,
    });
  };
  if (collectRequests) page.on("requestfinished", collect);
  try {
    await page.evaluate(readiness => {
      window.sportmapReadiness = readiness;
      window.sportmapMeasurement = null;
    }, readiness);
    await action();
    await usable();
    const times = await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(() => {
      const measurement = window.sportmapMeasurement;
      window.sportmapReadiness = null;
      const end = performance.now();
      resolve(measurement ? {
        feedbackMs: measurement.feedbackMs,
        clickListenerMs: measurement.clickAt === null ? null : measurement.clickAt - measurement.start,
        domUsableMs: measurement.domUsableMs,
        nextFrameMs: measurement.nextFrameMs,
        routeSkeletonMs: measurement.routeSkeletonMs,
        startedAt: performance.timeOrigin + measurement.start,
        usableMs: end - measurement.start,
        longTasks: window.sportmapRecentTasks.filter(task => task.start <= end && task.start + task.duration >= measurement.start)
          .map(task => ({ afterPointerMs: task.start - measurement.start, durationMs: task.duration })),
      } : null);
    }))));
    if (times?.domUsableMs == null || times.nextFrameMs == null) {
      throw new Error("No browser readiness timestamp for " + JSON.stringify(readiness));
    }
    const { startedAt, ...samples } = times;
    return collectRequests ? { ...samples, routeRequests: routeRequests.map(({ startedAt: requestStart, ...request }) => ({
      ...request, afterPointerMs: requestStart - startedAt,
    })) } : samples;
  } finally {
    if (collectRequests) page.off("requestfinished", collect);
  }
}

async function configureBrowser(context, page, profile) {
  const cdp = await context.newCDPSession(page);
  await cdp.send("Network.enable");
  await cdp.send("Network.emulateNetworkConditions", {
    offline: false, latency: profile.latency,
    downloadThroughput: profile.bytesPerSecond, uploadThroughput: profile.bytesPerSecond,
  });
  await cdp.send("Emulation.setCPUThrottlingRate", { rate: profile.cpu });
}

async function signIn(page, account) {
  await page.goto("/login?next=%2Fmy-games");
  await page.locator("input[name=email]").fill(account + "@example.test");
  await page.locator("input[name=password]").fill("Local-only test password 2026!");
  await page.locator("main button[type=submit]").click();
  await expect(page).toHaveURL(url => url.pathname === "/my-games");
}

async function measureWrites({ page, guest, press, profile }) {
  const { create, slots, lifecycle, schedule } = participationVi;
  const time = new Intl.DateTimeFormat("sv-SE", {
    dateStyle: "short", timeStyle: "short", timeZone: "Asia/Ho_Chi_Minh", hourCycle: "h23",
  });
  const upcoming = guest.getByRole("tab", { name: productVi.upcoming, exact: true });
  const actionNeeded = guest.locator("#tab-activity-action");
  const localStart = hours => time.format(new Date(Date.now() + hours * 3_600_000)).replace(" ", "T");
  const prepareSession = async () => {
    await page.goto("/games/new?venue=sample-binh-thanh");
    const form = page.locator("#creation-form");
    await expect(form).toHaveAttribute("data-guard-ready", "true");
    await form.locator("input[name=local_start]").fill(localStart(36));
    const gameId = "game-" + await form.locator("input[name=request_id]").inputValue();
    const detail = "/games/" + gameId;
    const creation = await mark(page, {
      pathname: detail, selector: "[data-game-actions][aria-busy='false']", pending: "#creation-form button[type=submit]:disabled",
    }, () => press(form.getByRole("button", { name: create.submit, exact: true })), async () => {
      await expect(page).toHaveURL(url => url.pathname === detail && url.searchParams.get("created") === "1");
      await expect(page.locator("[data-game-actions]")).toHaveAttribute("aria-busy", "false");
    });

    await guest.goto(detail + "/join");
    await press(guest.getByRole("button", { name: slots.request, exact: true }));
    await expect(guest.getByRole("status").filter({ hasText: slots.messages.pending })).toBeVisible();
    await page.goto("/my-games");
    const actionForm = 'form:has(input[name="gameId"][value="' + gameId + '"]):has(button[value="approve"])';
    const approve = page.locator(actionForm).getByRole("button", { name: slots.approve, exact: true });
    await expect(approve).toBeVisible();
    const approval = await mark(page, {
      pathname: "/my-games", selector: "main h1", absent: actionForm, pending: actionForm + " button[value='approve']:disabled",
    }, () => press(approve), () => expect(page.locator(actionForm)).toHaveCount(0));
    await guest.goto("/my-games");
    await press(upcoming);
    await expect(guest.locator("#slot-" + gameId).getByText(slots.messages.confirmed, { exact: true })).toBeVisible();
    return { gameId, detail, create: creation, approve: approval };
  };

  const finishSession = async gameId => {
    await press(page.getByRole("tab", { name: productVi.hosting, exact: true }));
    const cancel = page.locator('details').filter({ has: page.locator('input[name="gameId"][value="' + gameId + '"]') })
      .filter({ has: page.getByText(lifecycle.cancel, { exact: true }) });
    await press(cancel.locator("summary"));
    await cancel.locator("select[name=reason]").selectOption("other");
    await cancel.locator("input[name=confirm]").check();
    await press(cancel.getByRole("button", { name: lifecycle.cancelSubmit, exact: true }));
    await expect(cancel).toHaveCount(0);
  };

  const prior = edits ? await prepareSession() : null;
  for (let index = 0; index <= samples; index++) {
    const row = { profile: profile.name, index, warmth: index ? "warm" : "first-route-open" };
    if (!prior) {
      const session = await prepareSession();
      await finishSession(session.gameId);
      rows.push({ ...row, create: session.create, approve: session.approve });
      continue;
    }
    await page.goto(prior.detail + "/edit");
    const edit = page.locator("#schedule-form");
    await edit.locator("input[name=local_start]").fill(localStart(37 + index));
    await edit.locator("input[name=confirm]").check();
    const reschedule = await mark(page, {
      pathname: "/my-games", selector: "main [role='tablist']", pending: "#schedule-form button[type='submit']:disabled",
    }, () => press(edit.getByRole("button", { name: schedule.submit, exact: true })), async () => {
      await expect(page).toHaveURL(url => url.pathname === "/my-games" && url.searchParams.get("rescheduled") === "1");
      await expect(page.getByRole("tab", { name: productVi.hosting, exact: true })).toBeVisible();
    });
    await guest.reload();
    await press(actionNeeded);
    const slot = guest.locator("#slot-" + prior.gameId);
    await press(slot.getByRole("button", { name: slots.reconfirm, exact: true }));
    await press(upcoming);
    await expect(slot.getByText(slots.messages.confirmed, { exact: true })).toBeVisible();
    rows.push({ ...row, reschedule });
  }
  if (prior) await finishSession(prior.gameId);
}

try {
  for (const profile of profiles) {
    const context = await browser.newContext({ ...profile.context, baseURL: ready.origin, reducedMotion: "reduce" });
    try {
      await context.addInitScript(() => {
        window.sportmapRecentTasks = [];
        if (PerformanceObserver.supportedEntryTypes.includes("longtask")) {
          new PerformanceObserver(list => {
            for (const task of list.getEntries()) window.sportmapRecentTasks.push({ start: task.startTime, duration: task.duration });
            window.sportmapRecentTasks = window.sportmapRecentTasks.slice(-64);
          }).observe({ type: "longtask", buffered: true });
        }
        const begin = event => {
          if (!window.sportmapReadiness) return;
          const now = performance.now();
          if (!window.sportmapMeasurement) {
            window.sportmapMeasurement = {
              start: now, clickAt: null, feedbackMs: null, domUsableMs: null, nextFrameMs: null, routeSkeletonMs: null,
            };
          }
          if (event.type === "click") window.sportmapMeasurement.clickAt ??= now;
        };
        document.addEventListener("pointerdown", begin, true);
        document.addEventListener("click", begin, true);
        new MutationObserver(() => {
          const record = window.sportmapMeasurement;
          const readiness = window.sportmapReadiness;
          if (!record || !readiness) return;
          if (record.feedbackMs === null && document.querySelector(readiness.pending
            ?? ".nav-pending,[data-nav-pending='true'],.refresh-button[aria-busy='true'],dialog[open]")) {
            record.feedbackMs = performance.now() - record.start;
          }
          if (record.routeSkeletonMs === null && document.querySelector("main[aria-busy='true'] .route-skeleton")) {
            record.routeSkeletonMs = performance.now() - record.start;
          }
          if (record.domUsableMs !== null || location.pathname !== readiness.pathname) return;
          if (readiness.title && document.querySelector("main h1")?.textContent !== readiness.title) return;
          if (readiness.absent && document.querySelector(readiness.absent)) return;
          const target = document.querySelector(readiness.selector);
          if (!target?.getClientRects().length || target.closest("[inert], [aria-busy='true']")) return;
          record.domUsableMs = performance.now() - record.start;
          requestAnimationFrame(() => requestAnimationFrame(() => {
            record.nextFrameMs = performance.now() - record.start;
          }));
        }).observe(document, { subtree: true, childList: true, attributes: true, characterData: true });
      });

      const page = await context.newPage();
      const press = target => profile.name === "mobile" ? target.tap() : target.click();
      await configureBrowser(context, page, profile);
      await signIn(page, "host");
      if (writes) {
        const participant = await browser.newContext({ ...profile.context, baseURL: ready.origin, reducedMotion: "reduce" });
        try {
          const guest = await participant.newPage();
          await configureBrowser(participant, guest, profile);
          await signIn(guest, "player");
          await measureWrites({ page, guest, press, profile });
          console.log(`Measured ${profile.name}: ${samples} warm writes and 1 first write`);
        } finally {
          await participant.close();
        }
        continue;
      }
      const nav = section => page.locator("nav a[data-section=" + section + "]");
      await nav("explore").click();
      const link = page.locator("article h3 a").first();
      await expect(link).toBeVisible();

      for (let index = 0; index <= samples; index++) {
        const title = await link.innerText();
        const href = await link.getAttribute("href");
        const row = { profile: profile.name, index, warmth: index ? "warm" : "first-route-open" };
        if (!index) await page.screenshot({ path: new URL(profile.name + "-explore.png", output).pathname.slice(process.platform === "win32" ? 1 : 0) });
        const detail = { pathname: href.split("?")[0], selector: "[data-game-actions][aria-busy='false']", title };
        row.detail = await mark(page, detail, () => press(link), async () => {
          await expect(page).toHaveURL(url => url.pathname === detail.pathname);
          await expect(page.locator("main h1")).toHaveText(title);
          await expect(page.locator("[data-game-actions]")).toHaveAttribute("aria-busy", "false");
        });
        if (!index) await page.screenshot({ path: new URL(profile.name + "-detail.png", output).pathname.slice(process.platform === "win32" ? 1 : 0) });
        row.back = await mark(page, { pathname: "/", selector: "article h3 a" },
          () => press(page.locator("main a[href^='/']").first()), async () => {
            await expect(page).toHaveURL(url => url.pathname === "/");
            await expect(link).toBeVisible();
          });
        row.players = await mark(page, { pathname: "/players", selector: "main select", title: "Tìm bạn chơi" },
          () => press(nav("players")), async () => {
            await expect(page).toHaveURL(url => url.pathname === "/players");
            await expect(page.locator("main h1")).toHaveText("Tìm bạn chơi");
            await expect(page.locator("main select").first()).toBeVisible();
          });
        await nav("explore").click();
        await expect(link).toBeVisible();
        const map = page.getByRole("button", { name: /^(Lọc trên bản đồ|Bản đồ)$/ });
        row.map = await mark(page, { pathname: "/", selector: ".area-picker[open] .radius-option, .discovery-map-panel .radius-option" },
          () => press(map), async () => {
            await expect(page.getByRole("button", { name: /Áp dụng/ }).first()).toBeVisible();
          });
        await page.getByRole("button", { name: /^(Hủy|Đóng)$/ }).first().click();
        if (!row.detail || !row.back || !row.players || !row.map) throw new Error("No event timestamp for " + JSON.stringify(row));
        rows.push(row);
      }
      for (const [url, view] of [["/games/new", "create"], ["/my-games", "activity"]]) {
        await page.goto(url);
        await expect(page.locator("main h1").first()).toBeVisible();
        await page.screenshot({ path: new URL(profile.name + "-" + view + ".png", output).pathname.slice(process.platform === "win32" ? 1 : 0) });
      }
      console.log(`Measured ${profile.name}: ${samples} warm rounds and 1 first route open`);
    } finally {
      await context.close();
    }
  }
} finally {
  await browser.close();
  await writeFile(new URL("measurements.json", output), JSON.stringify(receipt, null, 2) + "\n");
}
