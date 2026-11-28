import { chromium, expect, webkit } from "@playwright/test";
import { checkV5MobileMap } from "./v5-mobile-map-browser.mjs";
import { routeTestRaster } from "./map-raster-source.mjs";
import { checkFootballRecruitment, checkFootballMatch, checkFootballSideMove, checkFootballReplacement, checkFootballWeekly } from "./v5-football-match-browser.mjs";
import { checkBadmintonClub, checkBadmintonPair, checkBadmintonPractice, checkBadmintonSession } from "./v5-badminton-browser.mjs";
import { checkPickleballPractice, checkPickleballSession, checkPickleballSocial } from "./v5-pickleball-browser.mjs";
import { checkTennisSession } from "./v5-tennis-browser.mjs";
import { checkBasketballSession } from "./v5-basketball-browser.mjs";
import { checkBilliardsSession } from "./v5-billiards-browser.mjs";
import { checkRunningSession, checkRunningWorkouts, checkTrailRun } from "./v5-running-browser.mjs";
import { checkCyclingFormats, checkCyclingSession } from "./v5-cycling-browser.mjs";
import { checkSwimmingSession } from "./v5-swimming-browser.mjs";
import { checkExpenseTransport, checkSessionExpenses } from "./v5-expense-browser.mjs";
import { checkCatalogCoverage } from "./v5-coverage-browser.mjs";
import { checkAttendanceReview } from "./v5-attendance-browser.mjs";
import { checkOperations } from "./v5-operations-browser.mjs";
import { checkSessionBoundary } from "./v5-session-boundary-browser.mjs";
import { checkOutdoorGroup } from "./v5-outdoor-group-browser.mjs";
import { checkProvinceBoundary, checkSearchSemantics } from "./v5-search-semantics-browser.mjs";
import { checkMapFailuresAndJoin } from "./v5-map-failures-browser.mjs";
import { checkCreateTransport } from "./v5-create-transport-browser.mjs";
import { checkProfileSetup } from "./v5-profile-browser.mjs";
import { checkLocationPermissions } from "./v5-location-permissions-browser.mjs";
import { checkExpiredOffer } from "./v5-expired-offer-browser.mjs";
import { checkVenueReview } from "./v5-venue-review-browser.mjs";
import { checkProfilePrivacy } from "./v5-profile-privacy-browser.mjs";
import { checkFinder } from "./v5-finder-browser.mjs";
import { checkRevisionQueue } from "./v5-revision-queue-browser.mjs";
import { checkMobileReadingStates } from "./v5-mobile-reading-states.mjs";
import { mkdir, writeFile } from "node:fs/promises";
import { setTimeout as delay } from "node:timers/promises";
import { fileURLToPath } from "node:url";
import { sessionLocationVi as copy } from "../../src/i18n/session-location-vi.ts";
import { uxV3Vi } from "../../src/i18n/ux-v3-vi.ts";
import { uxV4Vi } from "../../src/i18n/ux-v4-vi.ts";
import { guestSeatVi } from "../../src/i18n/guest-seats-vi.ts";
import { sessionPresetVi } from "../../src/i18n/session-presets-vi.ts";
import { positionVi } from "../../src/i18n/position-vi.ts";
import { participationVi } from "../../src/i18n/participation-vi.ts";
import { sessionTermsVi } from "../../src/i18n/session-terms-vi.ts";
import { sessionVi } from "../../src/i18n/session-vi.ts";
import { footballLineupVi } from "../../src/i18n/football-lineup-vi.ts";

export async function checkSessionLocations({ origin, db, hostId, playerId, partnerId, hostEmail, email, partnerEmail, password, native, setInboxUnavailable }) {
  expect(new URL(origin).hostname).toBe("127.0.0.1");
  const profiles = [[chromium, 390, true], [chromium, 1440, false], [webkit, 390, true]];
  const requestedProfile = process.env.SPORTMAP_V5_QA_PROFILE;
  const selectedProfiles = profiles.filter(([engine, width]) => !requestedProfile || engine.name() + "-" + width === requestedProfile);
  expect(selectedProfiles.length, "Select chromium-390, chromium-1440 or webkit-390 for a focused rerun").toBeGreaterThan(0);
  const run = process.env.SPORTMAP_V5_QA_RUN;
  if (run) expect(run).toMatch(/^[a-z0-9-]{1,40}$/);
  const outputLabel = run || requestedProfile;
  const target = (native ? "workerd" : "next") + (outputLabel ? "-" + outputLabel : "");
  const out = new URL("../../../../.local/qa/v5/locations-" + target + "/", import.meta.url);
  await mkdir(out, { recursive: true });
  const results = [];
  const failures = [];
  // On some Linux hosts Docker is run by root and Chromium needs a regular
  // user for WebGL. An isolated loopback Playwright server can own the browser.
  const chromiumEndpoint = process.env.SPORTMAP_QA_CHROMIUM_ENDPOINT
    ? new URL(process.env.SPORTMAP_QA_CHROMIUM_ENDPOINT) : null;
  if (chromiumEndpoint) {
    expect(chromiumEndpoint.protocol).toBe("ws:");
    expect(chromiumEndpoint.hostname).toBe("127.0.0.1");
  }
  for (const [engine, width, mobile] of selectedProfiles) {
    const [{ preexisting }] = (await db.query(`select coalesce(jsonb_agg(id),'[]') preexisting from sportmap.games
      where host_user_id in ($1,$2)`, [hostId, partnerId])).rows;
    // All QA browsers share one loopback address. Let the actual Worker login
    // window expire before WebKit's independent sign-ins and guest-link flow.
    if (native && engine === webkit && results.length > 0) await delay(60_000);
    const browser = engine === chromium && chromiumEndpoint
      ? await engine.connect(chromiumEndpoint.href) : await engine.launch();
    const context = await browser.newContext({ baseURL: origin, viewport: { width, height: 844 }, isMobile: mobile, hasTouch: mobile, reducedMotion: "reduce" });
    const player = await browser.newContext({ baseURL: origin, viewport: { width, height: 844 }, isMobile: mobile, hasTouch: mobile });
    const recordTrace = process.env.SPORTMAP_V5_QA_TRACE === "1";
    const traceOptions = { screenshots: true, snapshots: true };
    if (recordTrace) await Promise.all([context, player].map(tabContext => tabContext.tracing.start(traceOptions)));
    const page = await context.newPage();
    const guest = await player.newPage();
    const name = engine.name() + "-" + width;
    const errors = [];
    const failedRequests = [];
    const navigationAtErrors = [];
    const recentNavigations = [];
    const signInResponses = [];
    const activeRoutes = new Map();
    const press = async locator => {
      if (!mobile) return locator.click();
      // The fixture alternates between people. Activate their tab before WebKit waits for a stable touch target.
      if (engine === webkit) await locator.page().bringToFront();
      return locator.tap();
    };
    const screenshot = (suffix, tab = page) => tab.screenshot({ path: fileURLToPath(new URL(name + "-" + suffix + ".png", out)) });
    const observe = tab => {
      const pending = new Set();
      activeRoutes.set(tab, pending);
      const recordError = (message, location) => {
        errors.push(message);
        const resource = location && URL.canParse(location) ? new URL(location) : null;
        navigationAtErrors.push({ at: tab.url(), resource: resource ? resource.origin + resource.pathname : null,
          recent: [...recentNavigations], pending: [...pending].map(request => new URL(request.url()).pathname) });
      };
      tab.on("pageerror", error => recordError(error.message));
      tab.on("framenavigated", frame => {
        if (frame === tab.mainFrame() && frame.url().startsWith(origin)) {
          recentNavigations.push(new URL(frame.url()).pathname);
          if (recentNavigations.length > 8) recentNavigations.shift();
        }
      });
      tab.on("console", entry => {
        if (entry.type() !== "error") return;
        recordError(entry.text(), entry.location().url);
      });
      tab.on("request", request => {
        const url = new URL(request.url());
        if (url.origin === origin && (url.searchParams.has("_rsc") || request.method() === "POST")) pending.add(request);
      });
      tab.on("requestfinished", request => pending.delete(request));
      tab.on("response", response => {
        if (response.request().method() === "POST" && new URL(response.url()).pathname === "/login") {
          signInResponses.push({ status: response.status(), redirected: Boolean(response.headers()["x-action-redirect"] || response.headers().location) });
        }
      });
      tab.on("requestfailed", request => {
        pending.delete(request);
        const url = new URL(request.url());
        if (url.origin === origin) failedRequests.push({ path: url.pathname, rsc: url.searchParams.has("_rsc"),
          reason: request.failure()?.errorText });
      });
    };
    observe(page);
    observe(guest);
    await Promise.all([routeTestRaster(context), routeTestRaster(player)]);
    await context.addInitScript(() => {
      window.qaGpsCalls = 0;
      Object.defineProperty(navigator, "geolocation", { configurable: true, value: {
        getCurrentPosition() { window.qaGpsCalls += 1; },
      } });
    });
    // Explicit address-bar navigation in the fixture waits for outstanding route work.
    // Real in-app links below still exercise client navigation and pending feedback.
    const settle = tab => expect.poll(() => activeRoutes.get(tab).size, {
      message: "The current route mutation and RSC fetch finish before address-bar navigation",
    }).toBe(0);
    const navigate = async (tab, path, options) => {
      await settle(tab);
      return tab.goto(path, options);
    };
    const reload = async tab => {
      await settle(tab);
      return tab.reload();
    };
    const signIn = async (tab, address, next) => {
      await tab.locator("input[name=email]").fill(address);
      await tab.locator("input[name=password]").fill(password);
      await press(tab.locator("main button[type=submit]"));
      await expect(tab).toHaveURL(url => url.pathname === next);
    };
    const login = async (tab, address, next) => {
      await navigate(tab, "/login?next=" + encodeURIComponent(next));
      await signIn(tab, address, next);
    };

    let outsideBrowser, partnerContext;
    try {
      await login(page, hostEmail, "/games/new");
      const kind = page.locator("select[name=location_kind]");
      await page.locator("select[name=target_sport_id]").selectOption("running");
      if (mobile) {
        await press(page.getByRole("button", { name: uxV3Vi.chooseVenue, exact: true }));
        const venueDialog = page.getByRole("dialog", { name: uxV3Vi.chooseVenue });
        const venueQuery = venueDialog.getByRole("searchbox", { name: uxV3Vi.venueSearch, exact: true });
        await venueQuery.fill("QA địa điểm không có trong danh mục");
        await venueQuery.press("Enter");
        await press(venueDialog.getByRole("button", { name: copy.kind.meeting, exact: true }));
        await expect(kind).toBeFocused();
        await expect(kind).toHaveValue("meeting");
      } else {
        await kind.selectOption("meeting");
      }
      const [anchor] = (await db.query("select id,extensions.st_x(center) as lng,extensions.st_y(center) as lat from sportmap.cities where country_code='VN' and not exists(select from sportmap.venues v where v.city_id=cities.id and v.is_public) order by id limit 1")).rows;
      await page.locator("select[name=location_city_id]").selectOption(anchor.id);
      const title = "Điểm hẹn QA " + name;
      await page.locator("input[name=game_name]").fill(title);
      await page.locator("input[name=location_name]").fill(title);
      await page.locator("input[name=location_address]").fill("Quảng trường cạnh cổng chính");
      await page.locator("input[name=location_lng]").fill(String(Number(anchor.lng.toFixed(6))));
      await page.locator("input[name=location_lat]").fill(String(Number(anchor.lat.toFixed(6))));
      const longitude = await page.locator("input[name=location_lng]").inputValue();
      await press(page.getByRole("button", { name: copy.openMap }));
      const modal = page.getByRole("dialog", { name: copy.pinHeading });
      await expect(modal.getByRole("button", { name: copy.usePin })).toBeVisible();
      await press(modal.getByRole("button", { name: copy.cancel, exact: true }));
      await expect(page.getByRole("button", { name: copy.openMap })).toBeFocused();
      await expect(page.locator("input[name=location_lng]")).toHaveValue(longitude);
      expect(await page.evaluate(() => window.qaGpsCalls)).toBe(0);
      const [times] = (await db.query("select to_char((now()+interval '1 day') at time zone 'Asia/Ho_Chi_Minh','YYYY-MM-DD\"T\"HH24:MI') as start, to_char((now()+interval '2 days') at time zone 'Asia/Ho_Chi_Minh','YYYY-MM-DD\"T\"HH24:MI') as moved")).rows;
      await page.locator("input[name=local_start]").fill(times.start);
      await page.locator("input[name=location_ack]").check();
      await page.locator("input[name=guest_count]").fill("1");
      await expect(page.locator("input[name=participant_limit]")).toHaveValue("2");
      await page.locator("input[name=location_lat]").fill("0");
      await press(page.getByRole("button", { name: participationVi.create.submit }));
      await expect(kind).toHaveAttribute("aria-invalid", "true");
      await expect(kind).toBeFocused();
      await expect(page.locator("input[name=location_name]")).toHaveValue(title);
      await page.locator("input[name=location_lat]").fill(String(Number(anchor.lat.toFixed(6))));
      await expect(page.locator("input[name=location_ack]")).toBeChecked();
      await kind.scrollIntoViewIfNeeded();
      await screenshot("create-meeting");
      await press(page.getByRole("button", { name: participationVi.create.submit }));
      await expect(page).toHaveURL(/\/games\/game-[a-f0-9-]+[?]created=1$/);
      const game = new URL(page.url()).pathname;
      await expect(page.getByText(copy.labels.meeting, { exact: true })).toBeVisible();
      await expect(page.getByRole("link", { name: copy.mapDirections })).toBeVisible();
      await screenshot("detail-meeting");

      await navigate(guest, "/");
      const search = guest.getByRole("combobox", { name: uxV4Vi.search, exact: true });
      await search.fill(title);
      await search.press("Enter");
      const card = guest.locator("article#game-card-" + game.split("/").at(-1));
      await expect(card).toBeVisible();
      await expect(card.getByText(copy.labels.meeting, { exact: true })).toBeVisible();
      await press(card.locator(".card-actions a"));
      await expect(guest.locator("input[name=email]")).toBeEditable();
      await expect(guest).toHaveURL(url => url.pathname === "/login" && url.searchParams.get("next") === game + "/join");
      await signIn(guest, email, game + "/join");
      if (mobile) {
        await checkMapFailuresAndJoin({ context: player, title, game, screenshot });
      } else {
        await press(guest.getByRole("button", { name: participationVi.slots.request, exact: true }));
        await expect(guest.getByRole("status").filter({ hasText: participationVi.slots.messages.pending })).toBeVisible();
      }

      await press(page.getByRole("link", { name: guestSeatVi.manage }));
      await expect(page.getByText("Khách 1", { exact: true })).toBeVisible();
      await press(page.getByRole("button", { name: guestSeatVi.share }));
      const invitation = await page.getByRole("link", { name: guestSeatVi.openInvite }).getAttribute("href");
      expect(invitation).toMatch(/\/guest#[a-f0-9-]{36}$/);
      await screenshot("guest-management");
      let claim = guest;
      if (mobile) {
        outsideBrowser = await browser.newContext({ baseURL: origin, viewport: { width, height: 844 }, isMobile: true, hasTouch: true });
        claim = await outsideBrowser.newPage();
        observe(claim);
      }
      await navigate(claim, invitation);
      if (mobile) {
        await press(claim.getByRole("link", { name: guestSeatVi.login, exact: true }));
        await claim.locator("input[name=email]").fill(email);
        await claim.locator("input[name=password]").fill(password);
        await press(claim.locator("main button[type=submit]"));
        await expect(claim).toHaveURL(url => url.pathname === game + "/guest");
      }
      await press(claim.getByRole("button", { name: guestSeatVi.claim, exact: true }));
      await expect(claim.getByText(guestSeatVi.messages.linked, { exact: true })).toBeVisible();
      await reload(page);
      await expect(page.getByText(guestSeatVi.linked, { exact: true })).toBeVisible();
      expect((await db.query("select open_slots from sportmap.games where id=$1", [game.split("/").at(-1)])).rows[0].open_slots).toBe(1);

      await navigate(page, game + "/edit");
      await expect(page.locator("select[name=location_kind]")).toHaveValue("keep");
      await page.locator("input[name=local_start]").fill(times.moved);
      await expect(page.locator("input[name=local_start]")).toHaveValue(times.moved);
      await page.locator("#schedule-form input[name=confirm]").check();
      await screenshot("schedule");
      await press(page.getByRole("button", { name: participationVi.schedule.submit }));
      await expect(page).toHaveURL(/\/my-games\?rescheduled=1$/);
      const id = game.split("/").at(-1);
      const [stored] = (await db.query("select schedule_revision, (select status from sportmap.participations p where p.game_id=g.id) as request from sportmap.games g where id=$1", [id])).rows;
      expect(stored).toEqual({ schedule_revision: 1, request: "needs_reconfirmation" });
      await navigate(page, game + "/edit");
      await press(page.getByText(sessionTermsVi.heading, { exact: true }));
      const terms = page.locator("details").filter({ hasText: sessionTermsVi.heading });
      await terms.locator("input[name=title]").fill("Điểm hẹn QA đã sửa tên");
      const saveTerms = terms.getByRole("button", { name: sessionTermsVi.submit, exact: true });
      await press(saveTerms);
      await expect(terms.getByRole("status")).toHaveText(sessionTermsVi.messages.corrected);
      expect((await db.query("select schedule_revision from sportmap.games where id=$1", [id])).rows[0].schedule_revision).toBe(1);
      await terms.locator("select[name=fee]").selectOption("estimate");
      await terms.locator("input[name=amount]").fill("50000");
      await terms.getByLabel(sessionTermsVi.confirmFee).check();
      await press(saveTerms);
      await expect(terms.getByRole("status")).toHaveText(sessionTermsVi.messages.rescheduled);
      const [repriced] = (await db.query("select schedule_revision, brief->>'amount' as amount from sportmap.games where id=$1", [id])).rows;
      expect(repriced).toEqual({ schedule_revision: 2, amount: "50000" });
      await navigate(page, game);
      await expect(page.getByRole("heading", { name: "Điểm hẹn QA đã sửa tên", exact: true })).toBeVisible();
      await expect(page.getByText(participationVi.schedule.updated, { exact: true })).toBeVisible();
      await expect(page.getByText(/Dự kiến 50\.000\s*₫\/người/)).toBeVisible();
      for (const size of mobile ? [320, 360, 390, 430] : [1440]) {
        await page.setViewportSize({ width: size, height: 844 });
        expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(size);
      }
      if (mobile) {
        await settle(page);
        await checkV5MobileMap(page, screenshot);
      }
      let footballId;
      {
        await navigate(page, "/games/new?venue=sample-binh-thanh");
        const purpose = page.getByRole("combobox", { name: sessionPresetVi.purpose, exact: true });
        await purpose.selectOption("internal");
        await expect(page.locator("input[name=game_name]")).toHaveValue("Bóng đá · Đá nội bộ · Bình Thạnh");
        await purpose.selectOption("recruit");
        await expect(page.locator("input[name=game_name]")).toHaveValue("Bóng đá · Tuyển người · Bình Thạnh");
        await page.locator("input[name=game_name]").fill("Futsal QA tuyển thủ môn");
        await page.getByRole("combobox", { name: "Thể thức", exact: true }).selectOption("futsal");
        await page.getByLabel(positionVi.enable).check();
        await page.locator("select[name=choice-intensity]").selectOption("friendly");
        const settings = page.locator("#session-advanced-choices > summary");
        await expect(settings).toHaveText(sessionVi.advancedConditions);
        await press(settings);
        await page.locator("select[name=choice-surface]").selectOption("hard");
        await page.locator("input[name=host_plays]").check();
        await page.locator("input[name=guest_outfield]").fill("2");
        await page.locator("input[name=simultaneous]").fill("2");
        const [kickoff] = (await db.query(`select to_char((now()+interval '45 minutes') at time zone 'Asia/Ho_Chi_Minh','YYYY-MM-DD"T"HH24:MI') as start`)).rows;
        await page.locator("input[name=local_start]").fill(kickoff.start);
        if (mobile) {
          await page.setViewportSize({ width: 320, height: 844 });
          expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(320);
          await page.setViewportSize({ width: 390, height: 844 });
        }
        await screenshot("football-recruit");
        await press(page.getByRole("button", { name: participationVi.create.submit }));
        await expect(page.getByRole("heading", { name: "Futsal QA tuyển thủ môn", exact: true })).toBeVisible();
        await expect(page.getByText("Futsal", { exact: true })).toBeVisible();
        await expect(page.getByText("Sàn cứng", { exact: true })).toBeVisible();
        await screenshot("football-detail");
        footballId = new URL(page.url()).pathname.split("/").at(-1);
        const [open] = (await db.query("select open_slots from sportmap.games where id=$1", [footballId])).rows;
        await press(page.getByRole("link", { name: footballLineupVi.title, exact: true }));
        await expect(page.getByRole("heading", { name: footballLineupVi.title, exact: true })).toBeVisible();
        if (mobile) {
          await page.setViewportSize({ width: 320, height: 844 });
          expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(320);
          await page.setViewportSize({ width: 390, height: 844 });
        }
        await press(page.getByRole("button", { name: footballLineupVi.suggest, exact: true }));
        const selected = await page.locator("select[name^=seat-]").evaluateAll(selects => selects.map(field => field.value).sort());
        expect(selected).toEqual(["a", "b", "reserve"]);
        await press(page.getByRole("button", { name: footballLineupVi.save, exact: true }));
        await expect(page.getByRole("status")).toHaveText(footballLineupVi.saved);
        expect((await db.query("select open_slots from sportmap.games where id=$1", [footballId])).rows[0]).toEqual(open);
        await screenshot("football-lineup");
        await checkFootballSideMove({ page, guest, db, footballId, playerId, press, navigate, screenshot });
      }
      await checkFootballRecruitment({ page, guest, db, playerId, press, navigate, screenshot });
      await checkFootballMatch({ page, guest, db, hostId, playerId, press, navigate, screenshot, name });
      const badminton = await checkBadmintonSession({ page, guest, db, press, navigate, screenshot, name });
      await checkBadmintonPractice({ page, guest, db, playerId, press, navigate, screenshot, ...badminton });
      partnerContext = await browser.newContext({ baseURL: origin, viewport: { width, height: 844 }, isMobile:mobile, hasTouch:mobile });
      if (recordTrace) await partnerContext.tracing.start(traceOptions);
      await routeTestRaster(partnerContext);
      const partner = await partnerContext.newPage();
      observe(partner);
      await login(partner, partnerEmail, "/my-games");
      await checkProfileSetup({ page: partner, db, memberId: partnerId, press, navigate, screenshot, name });
      await checkFootballReplacement({ page, guest, replacement:partner, db, footballId, playerId, partnerId, press, navigate, screenshot });
      await checkFootballWeekly({ page, guest, partner, db, hostId, playerId, partnerId, press, navigate, screenshot, name });
      const pickleballMatch = await checkPickleballSession({ page, guest, partner, db, playerId, partnerId, press, navigate, screenshot, name });
      await checkBadmintonPair({ page, guest, partner, db, hostId, playerId, partnerId, press, navigate, reload, screenshot, name });
      await checkBadmintonClub({ page, guest, partner, db, hostId, playerId, partnerId, press, navigate, screenshot, name });
      await checkPickleballPractice({ page, guest, db, playerId, press, navigate, screenshot, name, competition: pickleballMatch });
      await checkPickleballSocial({ page, guest, db, playerId, press, navigate, screenshot, name });
      await checkTennisSession({ page, guest, partner, db, playerId, partnerId, press, navigate, screenshot, name });
      await checkBasketballSession({ page, guest, db, hostId, playerId, press, navigate, screenshot, name });
      await checkBilliardsSession({ page, guest, db, press, navigate, screenshot, name });
      const runPath = await checkRunningSession({ page, guest, db, playerId, press, navigate, screenshot, name });
      await checkSessionExpenses({ page, guest, partner, path: runPath, playerId, db, press, navigate, screenshot });
      await checkAttendanceReview({ page, guest, partner, partnerId, path: runPath, db, press, navigate, screenshot });
      await checkCyclingSession({ page, guest, db, playerId, press, navigate, screenshot, name });
      await checkCyclingFormats({ page, guest, partner, db, playerId, press, navigate, screenshot, name });
      await checkSwimmingSession({ page, guest, db, playerId, press, navigate, screenshot, name });
      await checkOutdoorGroup({ page, guest, db, hostId, press, navigate, screenshot, name });
      await checkSearchSemantics({ page: guest, navigate, press, screenshot: suffix => screenshot(suffix, guest) });
      await checkCatalogCoverage({ page, guest, db, origin, mobile, navigate, press, screenshot, name });
      await checkProvinceBoundary({ guest, db, navigate, press, screenshot, name });
      await checkOperations({ page, guest, db, hostId, native, origin, press, navigate, screenshot });
      await checkVenueReview({ page, guest, partner, db, press, navigate, screenshot, name });
      await checkProfilePrivacy({ partner, guest, db, playerId, partnerId, press, navigate, screenshot, name });
      const revisedGame = await checkRevisionQueue({ page, guest, partner, playerId, partnerId, db, press, navigate, screenshot, name });
      await checkTrailRun({ page, guest, db, playerId, press, navigate, screenshot, name });
      await checkRunningWorkouts({ page, guest, db, playerId, press, navigate, screenshot, name });
      if (mobile) {
        await checkMobileReadingStates({ guest, game: revisedGame, press, navigate, screenshot, setInboxUnavailable });
        await checkCreateTransport({ context, db, name, screenshot });
        await checkExpenseTransport({ context, path: runPath, playerId, db, screenshot });
        await checkLocationPermissions({ browser, origin, screenshot });
        await checkExpiredOffer({ context: player, db, hostId, playerId, name, screenshot });
      }
      await checkFinder({ guest, db, press, navigate, screenshot, mobile });
      await checkSessionBoundary({ page, login, navigate, press, screenshot, path: runPath, hostEmail, otherEmail: partnerEmail });
      expect(errors).toEqual([]);
      results.push({ engine: engine.name(), width, native, status: "PASS", checks: [
        "signed-in create without a catalog venue", "dialog cancel/focus and no GPS",
         "invalid pin and preserved draft", "guest discovery and login return", "request seat",
        "profile required errors link to visible controls; create on a fresh account or update bio while preserving prior identity and sports",
        "initial capacity and held guest", "transfer held seat to account", "reschedule and persisted revision",
        "title correction without revision and fee confirmation with revision", "football preset, futsal, title, goalkeeper quota, private roster and consent to move across sides",
        "seven-a-side booking and estimate, primary role selector, radius and rating filters, outfield approval and unchanged goalkeeper capacity",
        "a filtered public football opponent post starts a match between two representatives across provinces; both agree to revised terms, then cancel",
        "the captain sees attendance for one private football date, opens it to a drop-in, and a member withdraws without leaving the team",
        "late goalkeeper withdrawal opens that position, replacement reserves it, and both weather and representative cancellation notices reach the intended account",
        "opponent posting and playing-area, format and intensity filters",
        "badminton with two courts, a solo request to doubles after community level filtering, check-in, skill grouping, court loss and reconfirmation",
        "badminton updates court capacity and shuttle costs in the same revision and informs the confirmed player when the venue cancels shortly before play",
        "badminton fixed pairs wait for consent and two seats, release of a guest seat advances the queue, and both accept before court assignment",
        "a host block invalidates a pair offer in another player's open activity screen, releases both places, and hides the stale action on refresh",
        "badminton practice with an explicitly available host guide before the application, practice filter excludes social, and an approved novice request",
        "choosing the badminton group or swimming guide opens a clean form's task immediately, and cancelling a genuine draft warning preserves the draft",
        "a twelve-person badminton group with two courts publishes one date, holds the member seat, approves one drop-in without membership, and keeps the next date private",
        "pickleball partner preset to Finder, private opener and consent, fixed pair, scoped and NR filters, rating self-declaration, approval and joint reconfirmation",
        "pickleball refuses a pair above the average cap and a separate rating outside the individual cap, reserves nothing before approval, then admits eligible ratings and keeps seats during a rest",
        "pickleball drop practice filters separately from match play and displays the selected drill before a single approved application",
        "pickleball social lets a solo player join without a pair, check in and play a rotation without rewriting seat capacity",
        "tennis singles and score-free rally find and approve a solo player with matching NTRP; fourth place stays individual, pairs and club fees retain their own rules",
        "tennis court length keeps its actual end time after revision, rain cancellation reaches the player, and balls and lighting are recorded as separate external costs",
        "game chat for confirmed participants, private message report and moderator action, access revoked until reconfirmation after revision",
        "private favorite template and duplicate draft; new date, booking and guest counts reset, fresh registration, change sport and cancel venue picker without losing the draft",
        "group recurrence on two weekdays, member approval, private RSVP, typed public publication and preserved seat, explicit review, move and cancel one occurrence",
        "tennis club member and drop-in fees are distinct; a public guest sees and requests the per-session fee without acquiring membership",
        "outdoor group without a catalog venue, out-of-region pin recovery, recurring session with the agreed point, discover the game without adding an item to the venue catalog",
        "consensual group ownership transfer, granted calendar permissions and former owner leaving",
        "individual host transfer through authenticated inbox, acceptance and revoked former edit access",
        "basketball pickup, practice defaults, shared court and 3v3 winner rotation, schedule reconfirmation and two-team 5v5 agreement from a filtered opponent post",
        "a light basketball practice accepts a newcomer at the selected skill level, from card through host approval",
        "the last player fills a 5v5 full-court session at ten seats; a public shared pickup closes after a schedule change and notifies its confirmed player",
        "billiards Pool 9 rating source and filter, consent before approval, terms revision, explicit reconfirmation, private result and two-table rotation",
        "a guided billiards practice displays instruction and a loan cue before the novice requests a single seat and the host approves it",
        "Carom one-cushion excludes other disciplines at the same named grade; a verified incompatible club prevents a revision until the host selects a compatible club and the player reconfirms",
        "running by duration or pace group, filters requiring one matching group, join and change group, route revision and reconfirmation, private early-departure notice",
        "expenses after start, host allocation and external recording, participant dispute, revised share and retained amount, outsiders denied",
        "host absence reporting, preserved invalid explanation, disputed attendance, assigned moderator decision and private notice",
        "cycling groups, one-way return, rental terms, private waypoint reapproval after a road closure, and a private early-departure notice",
        "a new rider reads the operator's rental terms and asks the host in an approved chat before requesting any seat",
        "social no-drop and own-pace rides separate in the speed filter; Gravel and MTB keep course difficulty and permitted bikes distinct, and late weather cancellation notifies the confirmed rider",
        "swimming with reserved lanes, source depth, monthly pass, /100m filters, minimum ability and lane choice, reconfirmation, lessons and open-water information posts",
        "a pool closure cancels the lane session and notifies a confirmed swimmer; a separate pool buddy session uses public access, regular pace, approval and early-departure reporting",
        "compare time, place, level, fee and request links on enlarged football and pool cards without horizontal overflow or covered touch targets",
        "a fixed swimming group publishes one occurrence with a reserved lane and retains the separate group capacity and unpublished next date",
        "public catalog coverage with pinned region totals, sport and province filter, honest empty state, and access to propose or create",
        "empty coverage opens a scoped draft and invite, interest grants no seat, and converted facility enters the review queue only",
        "Vietnamese IME owns composition Enter, late Hanoi suggestion is discarded, and Back restores region and sport search",
        "venues less than 30 meters from either side of a sourced province boundary only appear in their selected province",
        "admin checks queue and committed job state, denies ordinary accounts, and sees correlated Worker timing",
        "venue review rejects duplicates, refuses a stale tab after a merge, restricts roles, and removes closed courts from public discovery",
        "host avatar sharing consent, revoked image ETag, hidden profile from a stale game detail, and blocked direct-chat link",
        "existing confirmed and waitlisted registrations follow distinct revision transitions after capacity, price, date and venue changes",
        "trail run requires the elevation source, is excluded by the road format filter, shows the turnaround and allows an approved request",
        "the trail summary and the pool's minimum ability appear before requesting a seat, and the card footer goes straight to the application",
        "run-walk and interval events at the same park have separate starts, entrances and pace semantics, show a fixed rendezvous, and each allow one approved request",
        "Finder distinguishes places with the same name and historic districts without widening boundaries, applies NTRP, restores the query on Back and removes individual filters",
        "shared-browser logout invalidates the other tab; Back, account switch and Forward respect current access",
        ...(mobile ? ["guest invite continues through sign-in", "mobile map launcher, choosing an area and radius, safe navigation, modal focus and 125% text",
          "long title at 320px in dark mode with 125% text, inbox streaming and retry on tablet, light account page and safe navigation in landscape",
        "map tiles, internal place search and the configured external geocoder fail, focus returns and authenticated registration still succeeds from list",
          "lost connection before and after create commit, form submission resumes with one session and an unchanged request ID",
          "lost connection before and after an expense commit, retry shows one item, one receipt and one notice",
          "expired offer reached from old notification cannot acquire a seat even with a skewed browser clock",
          "browser GPS grant, denial and retry, no exact coordinates in app requests, late fix cannot override a manual area"] : []),
      ] });
    } catch (error) {
      const partnerTab = partnerContext?.pages()[0];
      await Promise.allSettled([screenshot("FAILED"), screenshot("FAILED-player", guest),
        ...(partnerTab ? [screenshot("FAILED-partner", partnerTab)] : [])]);
      results.push({ engine: engine.name(), width, native, status: "FAIL", error: error.stack ?? String(error), errors, failedRequests, navigationAtErrors, signInResponses });
      failures.push(new Error(name + ": " + error.message, { cause: error }));
    } finally {
      if (recordTrace) {
        const keep = results.at(-1).status === "FAIL";
        const contexts = [["host", context], ["player", player], ["partner", partnerContext]];
        await Promise.allSettled(contexts.filter(([, tabContext]) => tabContext).map(([actor, tabContext]) =>
          tabContext.tracing.stop(keep ? { path: fileURLToPath(new URL(name + "-" + actor + "-trace.zip", out)) } : {})));
      }
      await outsideBrowser?.close();
      await partnerContext?.close();
      await player.close();
      await context.close();
      await browser.close();
      await writeFile(new URL("results.json", out), JSON.stringify(results, null, 2) + "\n");
      // Each engine runs the same synthetic actors against production quotas.
      // Clear this engine's owned sessions and their pair requests between runs.
      await db.query("delete from sportmap.games where host_user_id in ($1,$2) and not ($3::text::jsonb ? id)",
        [hostId, partnerId, JSON.stringify(preexisting)]);
      const { rows: [connection] } = await db.query(`select id from sportmap.player_invites
        where sender_id=$1 and recipient_id=$2 and sport_id='pickleball'`, [playerId, partnerId]);
      if (connection) {
        await db.query("delete from sportmap.user_notifications where target_path=$1", ["/players/chat/" + connection.id]);
        await db.query("delete from sportmap.player_invites where id=$1", [connection.id]);
      }
    }
    console.log(results.at(-1).status + " session locations", name, native ? "workerd" : "Next");
  }
  if (failures.length) throw new AggregateError(failures, failures.map(error => error.message).join("\n"));
}
