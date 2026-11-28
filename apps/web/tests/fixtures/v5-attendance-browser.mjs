import { expect } from "@playwright/test";
import { attendanceReviewVi as reviewVi } from "../../src/i18n/attendance-review-vi.ts";
import { coreVi } from "../../src/i18n/core-vi.ts";

export async function checkAttendanceReview({ page, guest, partner, partnerId, path, db, press, navigate, screenshot }) {
  const attendance = path + "/attendance";
  const casePanel = guest.locator("#attendance-review");
  await navigate(guest, attendance);
  await expect(casePanel.getByText(reviewVi.kinds["host-absent"], { exact: true })).toBeVisible();
  const send = async (kind, note, checkInvalid = false) => {
    const detail = casePanel.locator("details").filter({ has: guest.locator("summary").filter({ hasText: reviewVi.kinds[kind] }) });
    await press(detail.locator("summary"));
    const field = detail.getByRole("textbox", { name: reviewVi.label });
    if (checkInvalid) {
      const invalid = "Mời gọi 0901234567 để xác minh";
      await field.fill(invalid);
      await press(detail.getByRole("button", { name: reviewVi.submit, exact: true }));
      await expect(detail.getByRole("alert")).toHaveText(reviewVi.invalid);
      await expect(field).toHaveValue(invalid);
    }
    await field.fill(note);
    await press(detail.getByRole("button", { name: reviewVi.submit, exact: true }));
    await expect(casePanel.getByRole("status")).toHaveText(reviewVi.submitted);
  };
  const absent = "Tôi đã đợi tại cổng tới giờ tập trung";
  await send("host-absent", absent, true);

  await navigate(page, attendance);
  await page.getByLabel(coreVi.completeConfirm, { exact: true }).check();
  await press(page.getByRole("button", { name: coreVi.complete, exact: true }));
  await expect(page.getByText(coreVi.completed, { exact: true })).toBeVisible();
  await press(page.getByRole("button", { name: coreVi.absent, exact: true }));
  await expect(page.getByRole("status").filter({ hasText: coreVi.saved })).toBeVisible();
  await navigate(guest, attendance);
  await press(guest.getByRole("button", { name: coreVi.present, exact: true }));
  await expect(guest.getByText(coreVi.disputed, { exact: true })).toBeVisible();
  const disputed = "Tôi có mặt tại điểm hẹn nhưng phải về trước";
  await send("disputed", disputed);

  await db.query("insert into sportmap.moderators(user_id,country_code) values($1,'VN') on conflict do nothing", [partnerId]);
  await navigate(partner, "/moderation");
  const queue = partner.locator("#attendance-cases");
  await expect(queue.getByRole("heading", { name: reviewVi.queue, exact: true })).toBeVisible();
  const disputedCase = queue.locator("article").filter({ hasText: disputed, has: partner.locator('a[href="' + path + '"]') });
  await disputedCase.getByRole("textbox", { name: reviewVi.reviewReason }).fill("Đã đối chiếu giờ và điểm hẹn");
  await press(disputedCase.getByRole("button", { name: reviewVi.exclude, exact: true }));
  await expect(queue.getByRole("status")).toHaveText(reviewVi.reviewed);
  await expect(disputedCase).toHaveCount(0);
  await navigate(guest, attendance);
  await expect(casePanel.getByText(reviewVi.states.void, { exact: true })).toBeVisible();
  await expect(casePanel.getByText("Đã đối chiếu giờ và điểm hẹn", { exact: true })).toBeVisible();
  await casePanel.getByText(reviewVi.states.void, { exact: true }).scrollIntoViewIfNeeded();
  await screenshot("attendance-review", guest);
  const gameId = path.split("/").at(-1);
  const [record] = (await db.query("select count(*)::int n from sportmap.attendance_cases where game_id=$1 and resolution='void' and reviewed_by=$2", [gameId, partnerId])).rows;
  expect(record.n).toBe(1);
  await navigate(page, attendance);
  await expect(page.locator("#attendance-review")).toHaveCount(0);
}
