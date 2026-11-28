import { expect } from "@playwright/test";
import { courtRotationVi } from "../../src/i18n/court-rotation-vi.ts";

const copy = courtRotationVi.skillGroups;

export async function saveCourtGroup({ page, press, screenshot, name, label, courtNumber, checkFields }) {
  const editor = page.locator("main details").filter({ has: page.getByText(copy.title, { exact: true }) });
  await press(editor.locator("summary"));
  await press(editor.getByRole("button", { name: copy.add, exact: true }));
  await editor.getByRole("textbox", { name: copy.name(1), exact: true }).fill(label);
  const firstCourt = editor.locator("select[name=group-court-1]");
  const group = await firstCourt.inputValue();
  expect(group).toMatch(/^[a-f0-9-]{36}$/);
  if (courtNumber !== 1) {
    await editor.locator(`select[name=group-court-${courtNumber}]`).selectOption(group);
    await firstCourt.selectOption("");
  }
  await checkFields?.(editor);
  const seatFields = editor.locator('select[name^="group-seat-"]');
  for (const field of await seatFields.all()) await field.selectOption(group);
  const width = page.viewportSize().width;
  if (width < 500) {
    await page.setViewportSize({ width: 320, height: 844 });
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(320);
    await page.setViewportSize({ width, height: 844 });
  }
  await editor.getByRole("button", { name: copy.save, exact: true }).scrollIntoViewIfNeeded();
  await screenshot(name);
  await press(editor.getByRole("button", { name: copy.save, exact: true }));
  await expect(page.getByRole("status").filter({ hasText: copy.saved })).toBeVisible();
  return group;
}
