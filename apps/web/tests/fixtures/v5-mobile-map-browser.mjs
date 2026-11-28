import assert from "node:assert/strict";
import { expect } from "@playwright/test";
import { uxV3Vi } from "../../src/i18n/ux-v3-vi.ts";
import { discoveryV2Vi } from "../../src/i18n/discovery-v2-vi.ts";
import { vi } from "../../src/i18n/vi.ts";

export async function checkV5MobileMap(page, screenshot) {
  await page.goto("/");
  const map = page.getByRole("button", { name: uxV3Vi.floatingMap, exact: true });
  const navigation = page.locator(".primary-nav");
  await expect(map).toHaveCount(1);
  await expect(map).toBeInViewport();
  await expect(map).toHaveAttribute("data-floating", "false");
  const button = await map.boundingBox();
  assert.ok(button && button.height >= 44 && button.width >= 44, "The map launcher needs a 44×44 CSS-pixel touch target");
  await screenshot("mobile-find");

  // The first tap serves as the user interaction that ends route scroll restoration.
  const modal = page.getByRole("dialog");
  const dismiss = modal.getByRole("button", { name: discoveryV2Vi.closeMap, exact: true });
  await map.tap();
  await expect(modal).toBeVisible();
  await dismiss.tap();
  await expect(modal).toHaveCount(0);
  await expect(map).toBeFocused();
  await expect.poll(() => page.evaluate(() => getComputedStyle(document.body).overflow)).not.toBe("hidden");
  const lastCard = page.locator("article[id^=game-card-]").last();
  await expect(lastCard).toBeAttached();

  for (const width of [320, 360, 390, 430]) {
    await page.setViewportSize({ width, height: 844 });
    await lastCard.scrollIntoViewIfNeeded();
    await expect.poll(() => map.evaluate(button => button.parentElement.getBoundingClientRect().bottom),
      { message: `The inline launcher's anchor leaves the viewport at ${width} px` }).toBeLessThan(0);
    await expect(map, `The map floats at ${width} px`).toHaveAttribute("data-floating", "true");
    const [launcherBox, navBox] = await Promise.all([map.boundingBox(), navigation.boundingBox()]);
    assert.ok(launcherBox && navBox && launcherBox.y + launcherBox.height <= navBox.y, "The floating map cannot cover primary navigation");
    assert.ok(launcherBox.x >= 0 && launcherBox.x + launcherBox.width <= width);
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), width);
  }

  await page.setViewportSize({ width: 390, height: 844 });
  await lastCard.scrollIntoViewIfNeeded();
  const scrollBeforeOpen = await page.evaluate(() => window.scrollY);
  await map.tap();
  await expect(modal).toBeVisible();
  const apply = modal.getByRole("button", { name: discoveryV2Vi.applyArea, exact: true });
  await expect(apply).toBeInViewport();
  await expect(apply).toBeDisabled();
  const chooseArea = async () => {
    const search = modal.getByRole("searchbox", { name: vi.placeSearch, exact: true });
    await search.fill("Thảo Điền");
    await modal.getByRole("button", { name: vi.placeSubmit, exact: true }).tap();
    await modal.locator(".area-editor > div").first().getByRole("button", { name: /Sân mẫu Thảo Điền/ }).tap();
    const radius = modal.getByRole("button", { name: "5 km", exact: true });
    await radius.tap();
    await expect(radius).toHaveAttribute("aria-pressed", "true");
    await expect(apply).toBeEnabled();
  };
  await chooseArea();
  await expect(modal.getByText(vi.loadingMap, { exact: true })).toHaveCount(0);
  await expect(modal.getByText(vi.mapError, { exact: true })).toHaveCount(0);
  await screenshot("mobile-map-sheet");
  await dismiss.tap();
  await expect(modal).toHaveCount(0);
  await expect(map).toBeFocused();
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBeCloseTo(scrollBeforeOpen, 0);
  await expect.poll(() => page.evaluate(() => getComputedStyle(document.body).overflow)).not.toBe("hidden");
  await map.tap();
  await chooseArea();
  await apply.tap();
  await expect(modal).toHaveCount(0);
  await expect.poll(() => page.evaluate(() => history.state.sportmapDiscovery.query.area)).toMatchObject({
    mode: "radius", radiusKm: 5,
  });

  await page.setViewportSize({ width: 320, height: 844 });
  await page.evaluate(() => {
    document.documentElement.style.fontSize = "125%";
    window.scrollTo({ top: 0, behavior: "instant" });
  });
  await expect(map).toBeInViewport();
  await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth)).toBe(320);
  const account = page.locator("header details summary");
  const profileLabel = account.locator(".account-compact-label");
  await expect(profileLabel).toBeInViewport({ ratio: 1 });
  const fits = await profileLabel.evaluate(label => {
    const range = document.createRange();
    range.selectNodeContents(label);
    const bounds = label.getBoundingClientRect();
    return Array.from(range.getClientRects()).every(rect => rect.left >= bounds.left - 1 && rect.right <= bounds.right + 1);
  });
  assert.ok(fits, "The full account label must fit its column at 320 px with enlarged type");
  await account.tap();
  const menu = page.locator(".account-popover");
  await expect(menu).toBeVisible();
  const menuBox = await menu.boundingBox();
  assert.ok(menuBox && menuBox.x >= 0 && menuBox.x + menuBox.width <= 320, "The enlarged account menu must fit the viewport");
  await screenshot("mobile-account-320");
  await account.press("Escape");
  await expect(menu).toBeHidden();
  await expect(account).toBeFocused();
  assert.equal(await page.evaluate(() => matchMedia("(prefers-reduced-motion: reduce)").matches), true);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.evaluate(() => document.documentElement.style.removeProperty("font-size"));
}
