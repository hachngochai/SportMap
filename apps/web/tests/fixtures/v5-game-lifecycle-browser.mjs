import { expect } from "@playwright/test";
import { coreVi } from "../../src/i18n/core-vi.ts";
import { notificationVi } from "../../src/i18n/notification-vi.ts";
import { outdoorRouteVi } from "../../src/i18n/outdoor-route-vi.ts";
import { participationVi } from "../../src/i18n/participation-vi.ts";
import { productVi } from "../../src/i18n/product-vi.ts";
import { vi } from "../../src/i18n/vi.ts";

export async function cancelHostedSession({ page, db, press, id, title, reason }) {
  const { lifecycle } = participationVi;
  await press(page.getByRole("tab", { name: productVi.hosting, exact: true }));
  const hosted = page.locator("li").filter({ has: page.getByRole("heading", { name: title, exact: true }) })
    .filter({ has: page.getByText(lifecycle.cancel, { exact: true }) });
  await press(hosted.getByText(lifecycle.cancel, { exact: true }));
  await hosted.locator("select[name=reason]").selectOption(reason);
  await hosted.getByLabel(lifecycle.confirm, { exact: true }).check();
  await press(hosted.getByRole("button", { name: lifecycle.cancelSubmit, exact: true }));
  await expect.poll(async () => (await db.query("select status,cancellation_reason from sportmap.games where id=$1", [id])).rows[0])
    .toEqual({ status: "cancelled", cancellation_reason: reason });
}

export async function openCancellationNotice({ member, path, press, navigate, reason }) {
  await navigate(member, "/notifications");
  await press(member.locator("#tab-inbox-information"));
  const link = member.locator('a[href="' + path + '?from=inbox"]');
  const notice = member.locator("li").filter({ has: link }).filter({
    has: member.getByText(notificationVi.kinds.GameCancelled, { exact: true }),
  });
  await expect(notice).toBeVisible();
  await press(notice.locator('a[href="' + path + '?from=inbox"]'));
  await expect(member).toHaveURL(url => url.pathname === path);
  const { lifecycle } = participationVi;
  await expect(member.getByText(lifecycle.cancelledHint, { exact: true })).toBeInViewport();
  await expect(member.getByText(lifecycle.reason + " · " + lifecycle.reasons[reason], { exact: true })).toBeInViewport();
  await expect(member.getByText(participationVi.schedule.updated, { exact: true })).toHaveCount(0);
  await expect(member.getByRole("link", { name: vi.addCalendar, exact: true })).toHaveCount(0);
}

export async function checkEarlyDeparture({ page, guest, db, path, press, navigate, screenshot, label }) {
  const id = path.split("/").at(-1);
  const { departureReport: copy } = outdoorRouteVi;
  const attendance = path + "/attendance";
  // Advance this fixture session to the start window without changing the browser clock.
  const { rows } = await db.query("update sportmap.games set starts_at=now()-interval '1 minute' where id=$1 and starts_at>now() returning id", [id]);
  expect(rows).toEqual([{ id }]);
  await navigate(guest, path);
  await press(guest.getByRole("link", { name: copy.action, exact: true }));
  await expect(guest).toHaveURL(url => url.pathname === attendance);
  await expect(guest.getByText(copy.help, { exact: true })).toBeVisible();
  await press(guest.getByRole("button", { name: copy.action, exact: true }));
  await expect(guest.getByRole("status")).toHaveText(copy.saved);

  await navigate(page, "/notifications");
  await press(page.getByRole("tab", { name: coreVi.newNotices, exact: true }));
  const target = page.locator('a[href="' + attendance + '"]');
  const notice = page.locator("li").filter({ hasText: coreVi.noticeKinds.activity_left_early, has: target });
  await press(notice.locator('a[href="' + attendance + '"]'));
  await expect(page.getByRole("heading", { name: copy.seen, exact: true })).toBeVisible();
  expect((await db.query("select count(*)::int n from sportmap.attendance where game_id=$1", [id])).rows[0].n).toBe(0);
  await screenshot(label);
}
