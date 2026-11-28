import {areaControls} from './discovery-controls.mjs';
import {discoveryV2Vi as v2} from '../../src/i18n/discovery-v2-vi.ts';
import {aaVi} from "../../src/i18n/aa-vi.ts";
import {vi} from "../../src/i18n/vi.ts";
import {discoveryVi} from "../../src/i18n/discovery-vi.ts";
import {profileVi} from "../../src/i18n/profile-vi.ts";
import { mkdir } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { chromium, devices, expect, webkit } from "@playwright/test";
import { browserSessionCookies } from "./browser-session.mjs";

const evidence = fileURLToPath(new URL("../../../../.local/qa/navigation/", import.meta.url));

export async function checkNavigation({ origin, gameId, hostCookie, email, password }) {
  await mkdir(evidence, { recursive: true });
  for (const [name, browserType, device] of [
    ["chromium-desktop", chromium, "Desktop Chrome"],
    ["chromium-mobile", chromium, "Pixel 7"],
    ["webkit-mobile", webkit, "iPhone 13"],
  ]) {
    const browser = await browserType.launch();
    try {
      const context = await browser.newContext({ ...devices[device], baseURL: origin, reducedMotion: "reduce" });
      const page = await context.newPage();
      await page.goto("/");
      await expect(page.locator("header").getByRole("link", { name: "Đăng nhập", exact: true })).toBeVisible();
      const nav = page.getByRole("navigation", { name: "Điều hướng chính", exact: true });
      await expect(nav.getByRole("link")).toHaveCount(4);
      await expect(nav.getByRole("link", { name: "Khám phá" })).toHaveAttribute("aria-current", "location");
      await expect(page.locator("canvas.maplibregl-canvas")).toHaveCount(0);
      const discovery = page.getByRole("main").filter({ has: page.getByRole("heading", { name: aaVi.discover }) });
      await expect(discovery).toBeVisible();
      await expect(discovery).toHaveCSS("animation-name", "none");
      await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
      const sport = page.locator(".sm-sport-strip").getByRole("button", { name: "Cầu lông", exact: true });
      const advanced = async name => {
        await page.getByRole("button",{name:"Bộ lọc nâng cao",exact:true}).click();
        await page.getByRole("dialog").getByRole("button",{name,exact:true}).click();
      };
      await sport.click();
      await advanced(v2.skill);await page.getByRole("dialog").getByRole("combobox",{name:v2.skill,exact:true}).selectOption("advanced");await page.getByRole("button",{name:v2.applySkill,exact:true}).click();
      const details = page.locator(`a[href="/games/${gameId}"]`);
      await expect(details).toBeVisible();
      await details.click();
      await expect(page).toHaveURL("/games/" + gameId);
      await expect(nav.getByRole("link", { name: "Khám phá" })).toHaveAttribute("aria-current", "location");
      await page.getByRole("link", { name: "Quay lại · Khám phá" }).click();
      await expect(sport).toHaveAttribute("aria-pressed","true");
      await advanced(v2.skill);await expect(page.getByRole("dialog").getByRole("combobox",{name:v2.skill,exact:true})).toHaveValue("advanced");await page.getByRole("button",{name:aaVi.cancel,exact:true}).click();
      await page.evaluate(() => window.scrollTo(0, 0));
      await page.screenshot({ path: evidence + name + "-explore.png" });

      const venuesTab = page.getByRole("button", { name: "Sân chơi", exact: true });
      await page.route("**/api/discovery/venues", (route) => route.fulfill({ status: 503 }), { times: 1 });
      await venuesTab.click();
      await expect(page.getByRole("alert").filter({ hasText: "Chưa tải được danh sách địa điểm." })).toBeVisible();
      await page.getByRole("button", { name: "Thử lại", exact: true }).click();
      const emptyCourt = page.getByRole("listitem").filter({ hasText: "Sân thử không có kèo" });
      await expect(emptyCourt).toBeVisible();
      await expect(sport).toHaveAttribute("aria-pressed","true");
      await expect(page.getByRole("combobox", { name: "Trình độ", exact: true })).toHaveCount(0);
      await page.screenshot({ path: evidence + name + "-venues.png" });
      await page.route("https://tiles.openfreemap.org/**", (route) => route.abort());
      await areaControls(page).open();
      await expect(page.getByText(vi.mapError,{exact:true})).toBeVisible();
      await areaControls(page).close();
      await emptyCourt.locator("summary").click();
      await emptyCourt.getByRole("button", { name: "Tìm kèo quanh địa điểm này" }).click();
      await expect(details).toBeVisible();
      let searches = 0;
      page.on("request", request => { if (request.url().endsWith("/api/discovery/games")) searches++; });
      const area=areaControls(page);await area.open();
      await area.panel.getByRole("button", { name: "10 km", exact: true }).click();
      expect(searches).toBe(0);
      const radiusRequest = page.waitForRequest(request => request.url().endsWith("/api/discovery/games") && request.postDataJSON()?.area?.radiusKm === 10);
      await area.apply();
      const radiusBody=(await radiusRequest).postDataJSON();expect(radiusBody.area.center).toEqual({lng:105.824,lat:21.031});
      await expect(details).toBeVisible();
      expect(searches).toBe(1);
      console.log(`P0 direct radius passed: ${name}; one search, same selected center`);
      await details.click();
      await page.getByRole("link", { name: "Quay lại · Khám phá" }).click();
      await expect(sport).toHaveValue("badminton");
      await expect(details).toBeVisible();
      await advanced(v2.more);await page.getByRole("checkbox",{name:discoveryVi.waitlistOnly,exact:true}).click();await page.getByRole("button",{name:v2.applyMore,exact:true}).click();
      const waitlistCard = page.getByRole("article").filter({ hasText: "Kèo thử có hàng chờ" });
      await expect(waitlistCard.getByText("Đã đầy · có hàng chờ")).toBeVisible();
      await expect(waitlistCard.getByText("Cần người trong 6 giờ tới")).toHaveCount(0);
      await expect(waitlistCard.locator('a[href="/games/qa-full-court/join"]')).toBeVisible();
      await advanced(v2.more);await page.getByRole("checkbox",{name:discoveryVi.waitlistOnly,exact:true}).click();await page.getByRole("button",{name:v2.applyMore,exact:true}).click();
      await expect(details).toBeVisible();
      await expect(waitlistCard).toHaveCount(0);
      await expect(page.getByRole("link",{name:"Bạn cùng gu"})).toHaveCount(0);
      await nav.getByRole("link",{name:"Bạn chơi",exact:true}).click();
      await expect.poll(()=>new URL(page.url()).searchParams.get("next")).toBe("/players");

      await page.goto("/my-games#slot-sample-pickleball");
      await expect(page.locator('input[name="next"]')).toHaveValue("/my-games#slot-sample-pickleball");
      await page.goto("/games/" + gameId + "?from=inbox");
      await expect(page.getByRole("link", { name: "Quay lại · Hộp thư" })).toHaveAttribute("href", "/notifications");
      await expect(nav.getByRole("link", { name: "Hộp thư" })).toHaveAttribute("aria-current", "location");

      if (name === "chromium-desktop") {
        const join = `/games/${gameId}/join?from=inbox`;
        await page.locator(`a[href="${join}"]`).click();
        await expect.poll(() => new URL(page.url()).searchParams.get("next")).toBe(join);
        await page.locator('input[name="email"]').fill(email);
        await page.locator('input[name="password"]').fill(password);
        await page.locator('form button[type="submit"]').click();
        await expect(page).toHaveURL(join);
        await context.clearCookies();
      }

      await context.addCookies(browserSessionCookies(hostCookie,origin));
      let avatarRequests = 0;
      await page.route("**/api/profile/avatar*", route => { avatarRequests++; return route.fulfill({ status: 404 }); });
      await page.goto("/players?sport=tennis");
      await expect.poll(() => avatarRequests).toBe(1);
      await expect(page.locator("header img")).toHaveCount(0);
      const accountMenu = page.locator("header details");
      await accountMenu.locator("summary").focus();
      await page.keyboard.press("Enter");
      await expect(accountMenu).toHaveAttribute("open", "");
      await expect(accountMenu.getByRole("link", { name: profileVi.title, exact: true })).toBeVisible();
      await page.keyboard.press("Escape");
      await expect(accountMenu).not.toHaveAttribute("open", "");
      await expect(accountMenu.locator("summary")).toBeFocused();
      if (name === "chromium-mobile") {
        await accountMenu.locator("summary").click();
        await page.screenshot({ path: evidence + "p0_account_menu.png" });
        await page.keyboard.press("Escape");
      }
      await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
      await expect(page.getByRole("combobox", { name: "Môn thể thao", exact: true })).toHaveValue("tennis");
      await expect(page.locator("canvas.maplibregl-canvas")).toHaveCount(0);
      await page.goto("/players/profile?from=players");
      await expect(page).toHaveURL(/\/account\/edit\?from=players$/);
      await page.getByRole("link", { name: "Quay lại · Bạn chơi" }).click();
      await expect(page.getByRole("heading", { name: "Tìm bạn chơi" })).toBeVisible();

      await page.goto("/games/new");
      await expect(page.locator("#creation-form")).toHaveAttribute("data-guard-ready", "true");
      await page.locator('textarea[name="description"]').fill("Nội dung chưa lưu của QA");
      const warning = page.waitForEvent("dialog");
      page.once("dialog", (dialog) => dialog.dismiss());
      await page.getByRole("link", { name: "Quay lại · Khám phá" }).click();
      await expect((await warning).message()).toContain("thay đổi chưa lưu");
      await expect(page.locator('textarea[name="description"]')).toHaveValue("Nội dung chưa lưu của QA");
      console.log("Navigation browser passed: " + name);

      if (name === "chromium-desktop" && process.env.SPORTMAP_LIVE_TILES === "1") {
        const mapPage = await context.newPage();
        await mapPage.goto("/");
        await mapPage.getByRole("button", { name: "Sân chơi", exact: true }).click();
        await areaControls(mapPage).open();
        const map = mapPage.getByRole("region", { name: "Bản đồ địa điểm công cộng" });
        const canvas = map.locator("canvas.maplibregl-canvas");
        await expect(map.getByRole("button", { name: "Sân thử không có kèo", exact: true })).toBeVisible({ timeout: 25_000 });
        await expect(mapPage.getByText("Đang mở bản đồ…", { exact: true })).toBeHidden({ timeout: 25_000 });
        await expect(mapPage.getByText(vi.mapError,{exact:true})).toBeHidden();
        await canvas.evaluate((element) => { window.qaMapCanvas = element; });
        await areaControls(mapPage).close();await expect(canvas).toHaveCount(0);
        await areaControls(mapPage).open();await expect(canvas).toBeVisible();expect(await canvas.evaluate(element=>element===window.qaMapCanvas)).toBe(false);
        await map.screenshot({ path: evidence + "chromium-desktop-live-venues.png" });
        await mapPage.close();
        console.log("Live map passed: Chromium desktop");
      }
    } finally {
      await browser.close();
    }
  }
}
