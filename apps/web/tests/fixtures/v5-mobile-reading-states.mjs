import { expect } from "@playwright/test";
import { accountVi } from "../../src/i18n/account-vi.ts";
import { notificationVi } from "../../src/i18n/notification-vi.ts";
import { productVi } from "../../src/i18n/product-vi.ts";
import { profileVi } from "../../src/i18n/profile-vi.ts";
import { uiVi } from "../../src/i18n/ui-vi.ts";
import { vi } from "../../src/i18n/vi.ts";

export async function checkSessionCardOrder({ page, card, level, price, summary, width, label, screenshot }) {
  const original = page.viewportSize();
  const request = card.getByRole("link", { name: vi.requestSlotLink, exact: true });
  const fields = [
    card.locator(".card-meta"), card.locator(".card-venue"),
    ...(level ? [card.getByText(level)] : []),
    card.getByText(price, { exact: true }),
    ...(summary ? [card.getByText(summary, { exact: true })] : []),
    request,
  ];
  let largeText;
  try {
    if (original.width < 500) {
      await page.setViewportSize({ width, height: original.height });
      largeText = await page.addStyleTag({ content: "html { font-size: 125% }" });
    }
    await page.bringToFront();
    await page.evaluate(() => document.fonts.ready.then(() => true));
    for (const field of fields) await expect(field).toBeVisible();
    const boxes = await Promise.all(fields.map(field => field.boundingBox()));
    for (let i = 1; i < boxes.length; i++) {
      expect(boxes[i].y).toBeGreaterThanOrEqual(boxes[i - 1].y + boxes[i - 1].height - 1);
    }
    await request.scrollIntoViewIfNeeded();
    if (original.width < 500) {
      const target = await request.boundingBox();
      expect(target.width).toBeGreaterThanOrEqual(44);
      expect(target.height).toBeGreaterThanOrEqual(44);
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width);
      await expect.poll(() => request.evaluate(link => {
        const { x, y, width, height } = link.getBoundingClientRect();
        return link.contains(document.elementFromPoint(x + width / 2, y + height / 2));
      })).toBe(true);
    }
    await screenshot(label, page);
  } finally {
    if (largeText) await largeText.evaluate(style => style.remove());
    if (original.width < 500) await page.setViewportSize(original);
  }
}

export async function checkMobileReadingStates({ guest, game, press, navigate, screenshot, setInboxUnavailable }) {
  const original = guest.viewportSize();
  const heading = name => guest.getByRole("heading", { level: 1, name, exact: true });
  const nav = guest.getByRole("navigation", { name: productVi.navigation, exact: true });
  const noOverflow = () => expect.poll(() => guest.evaluate(() =>
    document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBe(0);
  const enlarge = () => guest.addStyleTag({ content: "html { font-size: 125% }" });
  const setTheme = async theme => {
    await navigate(guest, "/settings");
    await guest.locator(`input[name=theme][value=${theme}]`).check();
    await press(guest.getByRole("button", { name: accountVi.save, exact: true }));
    await expect(guest.locator("html")).toHaveAttribute("data-theme", theme);
  };

  await guest.setViewportSize({ width: 320, height: 680 });
  await setTheme("dark");
  await navigate(guest, game.path);
  await enlarge();
  await expect(heading(game.title)).toBeVisible();
  await expect(guest.locator("html")).toHaveCSS("color-scheme", "dark");
  await noOverflow();
  const back = guest.locator("main .page-back");
  expect((await back.boundingBox()).height).toBeGreaterThanOrEqual(44);
  await screenshot("detail-long-title-dark-320", guest);

  await guest.setViewportSize({ width: 768, height: 1024 });
  const pending = Promise.withResolvers();
  setInboxUnavailable(pending.promise);
  const inboxLink = nav.getByRole("link", { name: productVi.sections.inbox, exact: true });
  const loading = guest.getByRole("main", { name: productVi.loadingPage });
  const error = guest.getByRole("alert").filter({ hasText: notificationVi.conversationsFailed });
  try {
    await press(inboxLink);
    // Next can switch from the link hint to the skeleton while the RPC remains held.
    await expect.poll(() => guest.getByRole("status").evaluateAll((statuses, copy) => statuses.some(status =>
      (status.closest("main[aria-busy='true']") && status.textContent === copy.loadingPage)
      || (status.closest("a[data-section='inbox']") && status.getAttribute("aria-label") === copy.inbox
        && status.textContent === copy.opening && status.getClientRects().length > 0)), {
      loadingPage: productVi.loadingPage, inbox: productVi.openingSection(productVi.sections.inbox), opening: productVi.opening,
    })).toBe(true);
    await expect(inboxLink).toHaveAttribute("aria-current", "location");
    await noOverflow();
    await screenshot("inbox-loading-tablet", guest);
    pending.resolve();
    await expect(error).toBeVisible();
    await expect(loading).toHaveCount(0);
    await noOverflow();
    await screenshot("inbox-error-tablet", guest);
  } finally {
    pending.resolve();
    setInboxUnavailable(undefined);
  }
  await press(guest.getByRole("button", { name: uiVi.refresh, exact: true }));
  await expect(error).toHaveCount(0);
  await expect(guest.locator("#conversations").getByRole("heading", { name: notificationVi.conversations, exact: true })).toBeVisible();
  await noOverflow();

  await setTheme("light");
  await guest.setViewportSize({ width: 844, height: 390 });
  await navigate(guest, "/account");
  await enlarge();
  await expect(heading(profileVi.title)).toBeVisible();
  await expect(guest.locator("html")).toHaveCSS("color-scheme", "light");
  await noOverflow();
  const bounds = await nav.boundingBox();
  expect(bounds.y + bounds.height).toBeLessThanOrEqual(390);
  for (const link of await nav.getByRole("link").all()) {
    const target = await link.boundingBox();
    expect(target.width).toBeGreaterThanOrEqual(44);
    expect(target.height).toBeGreaterThanOrEqual(44);
  }
  await screenshot("account-landscape-enlarged", guest);
  await guest.setViewportSize(original);
}
