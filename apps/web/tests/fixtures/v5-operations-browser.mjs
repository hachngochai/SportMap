import { expect } from "@playwright/test";
import { operationsVi as copy } from "../../src/i18n/operations-vi.ts";

export async function checkOperations({ page, guest, db, hostId, native, origin, press, navigate, screenshot }) {
  const hidden = await guest.request.get("/admin/operations");
  expect(await hidden.text()).not.toContain(copy.heading);

  await db.query("insert into sportmap.administrators(user_id) values($1) on conflict do nothing", [hostId]);
  await db.query("select public.sportmap_process_due_jobs()");
  await navigate(page, "/admin");
  await press(page.getByRole("link", { name: copy.heading, exact: true }));
  await expect(page.getByRole("heading", { name: copy.heading, exact: true })).toBeVisible();
  await expect(page.getByText(new RegExp("^" + copy.lastJob))).toBeVisible();
  await expect(page.getByText(copy.emailOff, { exact: true })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(await page.evaluate(() => innerWidth));
  await screenshot("operations");
  if (native) {
    const probe = await fetch(origin + "/");
    expect(probe.ok).toBe(true);
    expect(probe.headers.get("X-SportMap-Request")).toMatch(/^[a-f0-9-]{36}$/);
    expect(probe.headers.get("Server-Timing")).toContain("sportmap;dur=");
    await probe.body?.cancel();
  }
}
