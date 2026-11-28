import { randomUUID } from "node:crypto";
import { mkdir } from "node:fs/promises";
import path from "node:path";
import { chromium, expect } from "@playwright/test";
import { createServerClient } from "@supabase/ssr";
import { z } from "zod";
import { chatVi } from "../../src/i18n/chat-vi.ts";
import { coreVi } from "../../src/i18n/core-vi.ts";
import { participationVi } from "../../src/i18n/participation-vi.ts";
import { productVi } from "../../src/i18n/product-vi.ts";
import { safetyVi } from "../../src/i18n/safety-vi.ts";
import { sessionLocationVi } from "../../src/i18n/session-location-vi.ts";
import { uxV4Vi } from "../../src/i18n/ux-v4-vi.ts";
import { vi } from "../../src/i18n/vi.ts";
import { privateJson, readJson } from "./lib.mjs";

const account = z.object({ email: z.email(), password: z.string().min(1) });
const configSchema = z.object({
  target: z.enum(["local", "hosted"]),
  origin: z.url(),
  supabaseUrl: z.url(),
  publishableKey: z.string().min(1),
  buildId: z.string().regex(/^[A-Za-z0-9_-]{6,64}$/),
  accounts: z.object({ host: account, player: account, moderator: account }),
  meeting: z.object({ city: z.string().min(1), lng: z.number().min(-180).max(180), lat: z.number().min(-90).max(90) }),
  accessStorageState: z.string().optional(),
});

export function releaseSmokeConfig(raw, target) {
  const parsed = configSchema.safeParse(raw);
  if (!parsed.success || parsed.data.target !== target) throw new Error("Invalid V5 QA configuration.");
  const config = parsed.data;
  const origins = [new URL(config.origin), new URL(config.supabaseUrl)];
  if (origins.some(url => url.username || url.password || url.pathname !== "/" || url.search || url.hash)) {
    throw new Error("V5 QA needs plain origins.");
  }
  if (target === "local" && origins.some(url => url.hostname !== "127.0.0.1" || url.protocol !== "http:")) {
    throw new Error("Local V5 QA needs loopback.");
  }
  if (target === "hosted" && (origins.some(url => url.protocol !== "https:" || url.hostname === "localhost"
    || url.hostname === "127.0.0.1" || url.hostname === "[::1]")
    || origins[0].hostname === "sportmap-staging.dangthanhdat2372006.workers.dev"
    || origins[1].hostname === "mcrdupewchjcerfsjegz.supabase.co")) {
    throw new Error("V5 hosted QA needs its own Worker and Supabase project.");
  }
  if (new Set(Object.values(config.accounts).map(actor => actor.email.toLowerCase())).size !== 3) {
    throw new Error("V5 QA needs three distinct synthetic accounts.");
  }
  return { ...config, origin: origins[0].origin, supabaseUrl: origins[1].origin };
}

async function accessCookies(config) {
  if (!config.accessStorageState) return [];
  const state = await readJson(config.accessStorageState);
  const host = new URL(config.origin).hostname;
  const cookies = state.cookies.filter(cookie => cookie.domain.replace(/^\./, "") === host
    && /^(CF_Authorization|CF_AppSession|__cf_bm)$/.test(cookie.name));
  if (!cookies.some(cookie => cookie.name === "CF_Authorization")) throw new Error("QA Access session missing.");
  return cookies;
}

async function signIn(page, config, actor) {
  const response = await page.goto("/login?next=/account", { waitUntil: "networkidle" });
  const buildMarker = JSON.stringify('"b":"' + config.buildId + '"').slice(1, -1);
  if (response?.status() !== 200 || new URL(page.url()).origin !== config.origin
    || !(await response.text()).includes(buildMarker)) throw new Error("V5 QA login build does not match.");
  await page.locator("input[name=email]").fill(actor.email);
  await page.locator("input[name=password]").fill(actor.password);
  const [submission] = await Promise.all([
    page.waitForResponse(reply => new URL(reply.url()).pathname === "/login" && reply.request().method() === "POST"),
    page.locator("main button[type=submit]").tap(),
  ]);
  try {
    await expect(page).toHaveURL(config.origin + "/account");
  } catch (error) {
    const feedback = (await page.locator("main [role=status], main [role=alert]").allTextContents()).join(" ");
    throw new Error(`V5 QA sign-in returned HTTP ${submission.status()}. ${feedback}`, { cause: error });
  }
  const cookies = await page.context().cookies(config.origin);
  const auth = createServerClient(config.supabaseUrl, config.publishableKey, {
    cookieOptions: { name: "sportmap-auth" },
    cookies: { getAll: () => cookies, setAll() {} },
  });
  const { data, error } = await auth.auth.getUser();
  if (error || data.user?.email !== actor.email) throw new Error("V5 QA account project or identity does not match.");
  return data.user.id;
}

export async function runV5ReleaseSmoke(raw, target, output) {
  const config = releaseSmokeConfig(raw, target);
  const access = await accessCookies(config);
  const label = "QA V5 " + randomUUID().slice(0, 12);
  const time = new Intl.DateTimeFormat("sv-SE", {
    dateStyle: "short", timeStyle: "short", timeZone: "Asia/Ho_Chi_Minh", hourCycle: "h23",
  });
  const kickoff = hours => time.format(new Date(Date.now() + hours * 3_600_000)).replace(" ", "T");
  const { create, slots, schedule, lifecycle } = participationVi;
  const receipt = { target, origin: config.origin, buildId: config.buildId, at: new Date().toISOString(),
    browser: "Chromium touch 390x844", status: "FAIL", checks: [], cleanup: "no session submitted" };
  await mkdir(output, { recursive: true });
  const browser = await chromium.launch();
  let stage = "authenticated accounts";
  let host, game;
  try {
    const pages = [];
    for (const actor of Object.values(config.accounts)) {
      const context = await browser.newContext({
        baseURL: config.origin, viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, reducedMotion: "reduce",
        storageState: { cookies: access, origins: [] },
      });
      const page = await context.newPage();
      pages.push({ page, user: await signIn(page, config, actor) });
    }
    const [hostActor, playerActor, moderatorActor] = pages;
    host = hostActor.page;
    const player = playerActor.page;
    const moderator = moderatorActor.page;
    expect(new Set(pages.map(actor => actor.user)).size).toBe(3);
    const moderation = await moderator.goto("/moderation");
    expect(moderation?.status()).toBe(200);
    await expect(moderator.getByRole("heading", { name: coreVi.moderation, exact: true })).toBeVisible();
    expect((await player.request.get("/moderation", { maxRedirects: 0 })).status()).toBe(404);
    receipt.checks.push("exact app build, three project-verified sessions and moderator access");

    stage = "publish a meeting without a catalog venue";
    await host.bringToFront();
    // A scripted select can fire before the hosted page's React handlers attach.
    await host.goto("/games/new", { waitUntil: "networkidle" });
    await host.locator("select[name=target_sport_id]").selectOption("running");
    await host.locator("select[name=location_kind]").selectOption("meeting");
    await host.locator("select[name=location_city_id]").selectOption(config.meeting.city);
    await host.locator("input[name=game_name]").fill(label);
    await host.locator("input[name=location_name]").fill(label);
    await host.locator("input[name=location_address]").fill("Điểm hẹn thử nghiệm");
    await host.locator("input[name=location_lng]").fill(String(config.meeting.lng));
    await host.locator("input[name=location_lat]").fill(String(config.meeting.lat));
    await host.locator("input[name=location_ack]").check();
    await host.locator("input[name=slots]").fill("1");
    await host.locator("input[name=local_start]").fill(kickoff(36));
    const requestId = await host.locator("#creation-form input[name=request_id]").inputValue();
    if (!z.uuid().safeParse(requestId).success) throw new Error("Missing session request ID.");
    game = "game-" + requestId;
    const detail = "/games/" + game;
    receipt.game = game;
    receipt.cleanup = "pending";
    await host.getByRole("button", { name: create.submit, exact: true }).tap();
    await expect(host).toHaveURL(config.origin + detail + "?created=1");
    await expect(host.getByText(sessionLocationVi.labels.meeting, { exact: true })).toBeVisible();
    await expect(host.getByText(sessionLocationVi.detailAddress.meeting + ": Điểm hẹn thử nghiệm", { exact: true })).toBeVisible();
    await host.screenshot({ path: path.join(output, "mobile-created.png") });
    receipt.checks.push(stage);

    stage = "discover, request and approve the last seat";
    await player.bringToFront();
    await player.goto("/", { waitUntil: "networkidle" });
    const search = player.getByRole("combobox", { name: uxV4Vi.search, exact: true });
    await search.fill(label);
    const result = player.waitForResponse(response => new URL(response.url()).pathname === "/api/discovery/games"
      && response.request().method() === "POST" && response.request().postDataJSON()?.query === label);
    await search.press("Enter");
    expect((await result).status()).toBe(200);
    await expect(player.locator(".discovery-results")).toHaveAttribute("aria-busy", "false");
    await player.locator("#game-card-" + game).getByRole("link", { name: vi.requestSlotLink, exact: true }).tap();
    await expect(player).toHaveURL(config.origin + detail + "/join");
    await player.getByRole("button", { name: slots.request, exact: true }).tap();
    await expect(player.getByRole("status").filter({ hasText: slots.messages.pending })).toBeVisible();
    await host.bringToFront();
    await host.goto("/my-games", { waitUntil: "networkidle" });
    const actions = host.locator('form:has(input[name="gameId"][value="' + game + '"]):has(button[value="approve"])');
    await actions.getByRole("button", { name: slots.approve, exact: true }).tap();
    await expect(actions).toHaveCount(0);
    await player.goto("/my-games#slot-" + game);
    const slot = player.locator("#slot-" + game);
    await expect(slot.getByText(slots.messages.confirmed, { exact: true })).toBeVisible();
    receipt.checks.push(stage);

    stage = "revise kickoff and reconfirm in another session";
    await host.goto(detail + "/edit", { waitUntil: "networkidle" });
    const form = host.locator("#schedule-form");
    await form.locator("input[name=local_start]").fill(kickoff(48));
    await form.locator("input[name=confirm]").check();
    await form.getByRole("button", { name: schedule.submit, exact: true }).tap();
    await expect(host).toHaveURL(config.origin + "/my-games?rescheduled=1");
    await player.bringToFront();
    await player.reload();
    await expect(slot.getByText(slots.messages.needs_reconfirmation, { exact: true })).toBeVisible();
    const chat = await player.request.get(detail + "/chat");
    expect((await chat.text()).includes(chatVi.unavailable)).toBe(true);
    const review = detail + "/join?group=reconfirm";
    await slot.locator('a[href="' + review + '"]').tap();
    await expect(player).toHaveURL(config.origin + review);
    await player.getByRole("button", { name: slots.reconfirm, exact: true }).tap();
    await expect(player.getByRole("status").filter({ hasText: slots.messages.confirmed })).toBeVisible();
    await player.goto(detail);
    await expect(player.getByRole("link", { name: chatVi.title, exact: true })).toBeVisible();
    await player.screenshot({ path: path.join(output, "mobile-reconfirmed.png") });
    receipt.checks.push(stage);

    stage = "send and moderate a session chat report";
    const chatPath = detail + "/chat";
    const chatMessage = "Tin nhắn kiểm thử " + label;
    await player.goto(chatPath, { waitUntil: "networkidle" });
    await player.getByRole("textbox", { name: chatVi.message, exact: true }).fill(chatMessage);
    await player.getByRole("button", { name: chatVi.send, exact: true }).tap();
    await expect(player.locator("ol li").getByText(chatMessage, { exact: true })).toBeVisible();
    await host.goto(chatPath, { waitUntil: "networkidle" });
    const message = host.locator("ol li").filter({ has: host.getByText(chatMessage, { exact: true }) });
    await message.locator("summary").filter({ hasText: safetyVi.report }).tap();
    const report = message.locator("form");
    await report.locator("select[name=reason]").selectOption("other");
    await report.getByRole("button", { name: safetyVi.submit, exact: true }).tap();
    await expect(report.getByRole("status")).toHaveText(safetyVi.saved);
    await moderator.goto("/moderation", { waitUntil: "networkidle" });
    const entry = moderator.locator("li").filter({ has: moderator.getByText(chatMessage, { exact: true }) });
    await expect(entry.getByText(coreVi.reportStates.pending, { exact: true })).toBeVisible();
    await entry.getByRole("button", { name: coreVi.reviewed, exact: true }).tap();
    await expect(entry.getByText(coreVi.reportStates.reviewed, { exact: true })).toBeVisible();
    await moderator.screenshot({ path: path.join(output, "mobile-moderation.png") });
    receipt.checks.push(stage);

    stage = "withdraw, revoke chat access and sign out";
    await player.goto("/my-games#slot-" + game, { waitUntil: "networkidle" });
    const withdraw = slot.getByRole("button", { name: slots.withdraw, exact: true });
    await withdraw.tap();
    await expect(withdraw).toHaveCount(0);
    await player.goto(chatPath);
    await expect(player.getByRole("heading", { name: chatVi.unavailable, exact: true })).toBeVisible();
    await player.goto("/account", { waitUntil: "networkidle" });
    await player.locator("main").getByRole("button", { name: participationVi.auth.signOut, exact: true }).tap();
    await expect(player).toHaveURL(config.origin + "/");
    const afterSignOut = await player.request.get("/my-games", { maxRedirects: 0 });
    expect(afterSignOut.status()).toBe(307);
    expect(new URL(afterSignOut.headers().location, config.origin).pathname).toBe("/login");
    receipt.checks.push(stage);
    receipt.status = "PASS";
  } catch (error) {
    receipt.failedAt = stage;
    throw new Error("V5 release smoke failed during " + stage + ".", { cause: error });
  } finally {
    try {
      if (game && host) {
        await host.bringToFront();
        const detail = "/games/" + game;
        const probe = await host.goto(detail);
        const missing = host.getByRole("heading", { name: productVi.unavailablePage, exact: true });
        if (probe?.status() === 404 || await missing.isVisible()) {
          receipt.cleanup = "session absent";
        } else {
          await expect(host.getByRole("heading", { name: label, exact: true })).toBeVisible();
          await host.goto("/my-games");
          await host.locator("#tab-activity-hosting").tap();
          const cancel = host.locator("details").filter({ has: host.locator('input[name="gameId"][value="' + game + '"]') })
            .filter({ has: host.getByText(lifecycle.cancel, { exact: true }) });
          await cancel.locator("summary").tap();
          await cancel.locator("select[name=reason]").selectOption("other");
          await cancel.locator("input[name=confirm]").check();
          await cancel.getByRole("button", { name: lifecycle.cancelSubmit, exact: true }).tap();
          await expect(cancel).toHaveCount(0);
          await host.goto(detail);
          await expect(host.getByText(lifecycle.cancelledHint, { exact: true })).toBeVisible();
          receipt.cleanup = "cancelled";
        }
      }
    } catch (error) {
      receipt.status = "FAIL";
      receipt.cleanup = "failed";
      throw new Error("V5 QA session cleanup failed. Check the receipt for the owned test game.", { cause: error });
    } finally {
      await browser.close();
      await privateJson(path.join(output, "receipt.json"), receipt);
    }
  }
  return receipt;
}
