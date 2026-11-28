import { expect } from "@playwright/test";
import { discoveryV2Vi } from "../../src/i18n/discovery-v2-vi.ts";
import { participationVi } from "../../src/i18n/participation-vi.ts";
import { uxV3Vi } from "../../src/i18n/ux-v3-vi.ts";
import { uxV4Vi } from "../../src/i18n/ux-v4-vi.ts";
import { vi } from "../../src/i18n/vi.ts";

export async function checkMapFailuresAndJoin({ context, title, game, screenshot }) {
  // Keep deliberate provider failures separate from the main fixture's console checks.
  const page = await context.newPage();
  const uncaught = [];
  const tileCalls = [];
  page.on("pageerror", error => uncaught.push(error.message));
  const unavailable = route => {
    tileCalls.push(new URL(route.request().url()).hostname);
    return route.abort("failed");
  };
  await page.route("https://tiles.openfreemap.org/**", unavailable);
  await page.route("https://tile.openstreetmap.org/**", unavailable);
  let catalogAvailable = false;
  await page.route("**/api/discovery/places", route => catalogAvailable ? route.continue() : route.fulfill({ status: 503, json: {} }));
  try {
    await page.goto("/");
    const launcher = page.getByRole("button", { name: uxV3Vi.floatingMap, exact: true });
    await launcher.tap();
    const sheet = page.getByRole("dialog", { name: discoveryV2Vi.areaTitle, exact: true });
    await expect(sheet.getByText(vi.mapError, { exact: true })).toBeVisible({ timeout: 25_000 });
    expect(tileCalls.length).toBeGreaterThan(0);
    const place = sheet.getByRole("searchbox", { name: vi.placeSearch, exact: true });
    await place.fill("Thảo Điền");
    await sheet.getByRole("button", { name: vi.placeSubmit, exact: true }).tap();
    await expect(sheet.getByText(vi.placeFailed, { exact: true })).toBeVisible();
    await expect(place).toHaveValue("Thảo Điền");
    await screenshot("map-provider-unavailable", page);
    catalogAvailable = true;
    const unknown = "Công viên Mây Hồng thử nghiệm";
    await place.fill(unknown);
    await sheet.getByRole("button", { name: vi.placeSubmit, exact: true }).tap();
    const geocode = sheet.getByRole("button", { name: vi.geocodeSubmit, exact: true });
    await expect(geocode).toBeVisible();
    const result = page.waitForResponse(response => new URL(response.url()).pathname === "/api/discovery/geocode"
      && response.request().method() === "POST");
    await geocode.tap();
    const response = await result;
    expect(response.status()).toBe(503);
    expect(response.request().postDataJSON()).toBe(unknown);
    expect(response.headers()["cache-control"]).toBe("no-store");
    await expect(sheet.getByText(vi.geocodeFailed, { exact: true })).toBeVisible();
    await expect(place).toHaveValue(unknown);
    await screenshot("map-geocoder-unavailable", page);
    await sheet.getByRole("button", { name: discoveryV2Vi.closeMap, exact: true }).tap();
    await expect(sheet).toHaveCount(0);
    await expect(launcher).toBeFocused();
    await expect.poll(() => page.evaluate(() => getComputedStyle(document.body).overflow)).not.toBe("hidden");

    const search = page.getByRole("combobox", { name: uxV4Vi.search, exact: true });
    await search.fill(title);
    await search.press("Enter");
    const card = page.locator("#game-card-" + game.split("/").at(-1));
    await expect(card).toBeVisible();
    await card.locator(".card-actions a").tap();
    await expect(page).toHaveURL(url => url.pathname === game + "/join");
    await page.getByRole("button", { name: participationVi.slots.request, exact: true }).tap();
    await expect(page.getByRole("status").filter({ hasText: participationVi.slots.messages.pending })).toBeVisible();
    expect(uncaught).toEqual([]);
  } finally {
    await page.close();
  }
}
