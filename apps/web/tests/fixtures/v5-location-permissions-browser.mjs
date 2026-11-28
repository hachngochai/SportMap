import { expect } from "@playwright/test";
import { deviceLocationVi as gps } from "../../src/i18n/device-location-vi.ts";
import { discoveryV2Vi } from "../../src/i18n/discovery-v2-vi.ts";
import { uxV3Vi } from "../../src/i18n/ux-v3-vi.ts";
import { uxV4Vi } from "../../src/i18n/ux-v4-vi.ts";
import { vi } from "../../src/i18n/vi.ts";
import { routeTestRaster } from "./map-raster-source.mjs";

export async function checkLocationPermissions({ browser, origin, screenshot }) {
  const geolocation = { longitude: 106.71234567, latitude: 10.81234567, accuracy: 30 };
  const context = await browser.newContext({ baseURL: origin, viewport: { width: 390, height: 844 },
    isMobile: true, hasTouch: true, geolocation });
  const received = [];
  const errors = [];
  const observe = tab => {
    tab.on("pageerror", error => errors.push(error.message));
    tab.on("request", request => {
      if (new URL(request.url()).origin === origin) received.push(request.url(), request.postData());
    });
  };
  const openArea = async tab => {
    await tab.goto("/");
    await tab.getByRole("button", { name: uxV3Vi.floatingMap, exact: true }).tap();
    return tab.getByRole("dialog", { name: discoveryV2Vi.areaTitle, exact: true });
  };
  try {
    await routeTestRaster(context);
    const page = await context.newPage();
    observe(page);
    const sheet = await openArea(page);
    const locate = sheet.getByRole("button", { name: gps.locate, exact: true });
    const applied = sheet.getByRole("button", { name: discoveryV2Vi.applyArea, exact: true });
    await expect(locate).toBeEnabled();
    await expect(sheet.getByText(gps.statuses.located, { exact: true })).toHaveCount(0);
    await expect(applied).toBeDisabled();
    const permission = () => page.evaluate(async () => (await navigator.permissions.query({ name: "geolocation" })).state);

    await context.grantPermissions(["geolocation"], { origin });
    await expect.poll(permission).toBe("granted");
    await locate.tap();
    await expect(sheet.getByText(gps.statuses.located, { exact: true })).toBeVisible();
    await expect(applied).toBeDisabled();
    await context.clearPermissions();
    await context.grantPermissions([], { origin });
    await expect.poll(permission).toBe("denied");
    await locate.tap();
    await expect(sheet.getByText(gps.statuses.denied, { exact: true })).toBeVisible();
    await expect(sheet.getByRole("button", { name: gps.searchHere, exact: true })).toHaveCount(0);
    await screenshot("map-location-denied", page);
    await context.grantPermissions(["geolocation"], { origin });
    await sheet.getByRole("button", { name: uxV4Vi.retry, exact: true }).tap();
    await expect(sheet.getByText(gps.statuses.located, { exact: true })).toBeVisible();
    await expect(applied).toBeDisabled();

    const late = await context.newPage();
    observe(late);
    await late.addInitScript(({ latitude, longitude, accuracy }) => {
      Object.defineProperty(navigator, "geolocation", { value: {
        getCurrentPosition(success) {
          window.qaDeliverPosition = () => success({ coords: { latitude, longitude, accuracy }, timestamp: Date.now() });
        },
      } });
    }, geolocation);
    const editor = await openArea(late);
    await editor.getByRole("button", { name: gps.locate, exact: true }).tap();
    await expect.poll(() => late.evaluate(() => typeof window.qaDeliverPosition)).toBe("function");
    const lookup = editor.getByRole("searchbox", { name: vi.placeSearch, exact: true });
    await lookup.fill("Thảo Điền");
    await editor.getByRole("button", { name: vi.placeSubmit, exact: true }).tap();
    await editor.getByRole("button", { name: /Sân mẫu Thảo Điền/ }).last().tap();
    await late.evaluate(() => window.qaDeliverPosition());
    await expect(editor.getByText(gps.statuses.located, { exact: true })).toHaveCount(0);
    await expect(editor.getByRole("button", { name: gps.searchHere, exact: true })).toHaveCount(0);
    await expect(editor.getByRole("button", { name: discoveryV2Vi.applyArea, exact: true })).toBeEnabled();
    expect(received.filter(Boolean).some(text => text.includes(String(geolocation.longitude)) || text.includes(String(geolocation.latitude)))).toBe(false);
    expect(errors).toEqual([]);
  } finally {
    await context.close();
  }
}
