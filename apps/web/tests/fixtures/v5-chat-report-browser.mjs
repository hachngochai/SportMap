import { expect } from "@playwright/test";
import { chatVi } from "../../src/i18n/chat-vi.ts";
import { coreVi } from "../../src/i18n/core-vi.ts";
import { safetyVi } from "../../src/i18n/safety-vi.ts";

export async function checkChatAndReport({ page, guest, partner, db, partnerId, path, press, navigate, screenshot, name }) {
  const chatPath = path + "/chat";
  await navigate(partner, chatPath);
  await expect(partner.getByRole("heading", { name: chatVi.unavailable, exact: true })).toBeVisible();
  await expect(partner.getByRole("textbox", { name: chatVi.message, exact: true })).toHaveCount(0);
  expect((await guest.request.get("/moderation")).status()).toBe(404);

  const send = async (tab, text) => {
    await tab.getByRole("textbox", { name: chatVi.message, exact: true }).fill(text);
    await press(tab.getByRole("button", { name: chatVi.send, exact: true }));
    await expect(tab.locator("ol li").getByText(text, { exact: true })).toBeVisible();
  };
  await navigate(guest, path);
  await press(guest.getByRole("link", { name: chatVi.title, exact: true }));
  await expect(guest).toHaveURL(url => url.pathname === chatPath);
  const question = "Mình sẽ đến từ cổng chính. Mọi người gặp ở đâu?";
  await send(guest, question);
  await navigate(page, chatPath);
  await expect(page.locator("ol li").getByText(question, { exact: true })).toBeVisible();
  const reply = "Tin kiểm thử quy trình báo cáo QA " + name;
  await send(page, reply);
  await navigate(guest, chatPath);
  const replyRow = guest.locator("ol li").filter({ has: guest.getByText(reply, { exact: true }) });
  await press(replyRow.locator("summary").filter({ hasText: safetyVi.report }));
  const report = replyRow.locator("form");
  await report.locator("select[name=reason]").selectOption("other");
  const messageId = await report.locator("input[name=id]").inputValue();
  await press(report.getByRole("button", { name: safetyVi.submit, exact: true }));
  await expect(report.getByRole("status")).toHaveText(safetyVi.saved);
  await screenshot("game-chat-report", guest);

  await db.query("insert into sportmap.moderators(user_id,country_code) values($1,'VN') on conflict do nothing", [partnerId]);
  await navigate(partner, "/moderation");
  const entry = partner.locator("li").filter({ has: partner.getByText(reply, { exact: true }) });
  await expect(entry.getByText(coreVi.reportStates.pending, { exact: true })).toBeVisible();
  const reportId = await entry.locator("input[name=report]").inputValue();
  await press(entry.getByRole("button", { name: coreVi.reviewed, exact: true }));
  await expect(entry.getByText(coreVi.reportStates.reviewed, { exact: true })).toBeVisible();
  await screenshot("game-chat-moderation", partner);
  const [receipt] = (await db.query(`select r.status, r.target_id,
    (select count(*)::int from sportmap.user_notifications n where n.recipient_id=r.reporter_id
      and n.dedup_key='report:'||r.id::text) notices from sportmap.safety_reports r where r.id=$1`, [reportId])).rows;
  expect(receipt).toEqual({ status: "reviewed", target_id: messageId, notices: 1 });
  return { chatPath, reply };
}
