import { expect } from "@playwright/test";
import { sessionExpenseVi as copy } from "../../src/i18n/session-expense-vi.ts";

export async function addSessionExpense({ page, press, label, total, people }) {
  const composer = page.locator("details").filter({ has: page.locator("summary").filter({ hasText: copy.new }) });
  if (await composer.getAttribute("open") === null) await press(composer.locator(":scope > summary"));
  await composer.locator("input[name=label]").fill(label);
  await composer.locator("input[name=total]").fill(total);
  await expect(composer.locator("input[name=people]:checked")).toHaveCount(people);
  await press(composer.getByRole("button", { name: copy.save, exact: true }));
  const item = page.locator("main > ul > li").filter({ has: page.getByRole("heading").filter({ hasText: label }) });
  await expect(item).toBeVisible();
  return item;
}

export async function checkSessionExpenses({ page, guest, partner, path, playerId, db, press, navigate, screenshot }) {
  await expect(page).toHaveURL(url => url.pathname === path + "/attendance");
  await press(page.getByRole("link", { name: copy.heading, exact: true }));
  await expect(page.getByRole("heading", { name: copy.heading, exact: true })).toBeVisible();
  const section = title => page.locator("details").filter({ has: page.locator("summary").filter({ hasText: title }) });
  const item = await addSessionExpense({ page, press, label: "Nước và dụng cụ QA", total: "120000", people: 2 });
  const player = "player:" + playerId;
  const recording = item.locator("form").filter({ has: page.locator('input[name=person][value="' + player + '"]') }).locator("..");
  await press(recording.locator(":scope > summary"));
  await recording.locator("input[name=amount]").fill("25000");
  await press(recording.getByRole("button", { name: copy.mark, exact: true }));
  await expect(item.getByText(/Đã ghi nhận ngoài app · 25\.000/)).toBeVisible();

  await navigate(guest, path + "/expenses");
  await expect(guest.getByText(copy.offApp, { exact: true })).toBeVisible();
  await expect(guest.getByRole("heading", { name: /Phần của bạn · 60\.000/ })).toBeVisible();
  await expect(guest.getByText(/Đã ghi nhận ngoài app · 25\.000/)).toBeVisible();
  await expect(guest.getByText(copy.new, { exact: true })).toHaveCount(0);
  await expect(guest.getByRole("heading", { name: /^Chủ buổi/ })).toHaveCount(0);
  await press(guest.locator("summary").filter({ hasText: copy.reply }));
  await guest.locator("textarea[name=note]").fill("Đề nghị kiểm tra phần dụng cụ");
  await press(guest.getByRole("button", { name: copy.dispute, exact: true }));
  await expect(guest.getByText(copy.disputed, { exact: true })).toBeVisible();

  await navigate(page, path + "/expenses");
  await expect(item.getByText("Đề nghị kiểm tra phần dụng cụ", { exact: true })).toBeVisible();
  await screenshot("expenses-review");
  const edit = section(copy.edit);
  await press(edit.locator(":scope > summary"));
  await edit.locator("input[name=total]").fill("40000");
  await press(edit.getByRole("button", { name: copy.save, exact: true }));
  await expect(item.getByText(copy.mismatch, { exact: true })).toBeVisible();
  await expect(item.getByText(copy.disputed, { exact: true })).toHaveCount(0);
  await expect(item.getByText(copy.history, { exact: true })).toBeVisible();

  await navigate(guest, path + "/expenses");
  await expect(guest.getByRole("heading", { name: /Phần của bạn · 20\.000/ })).toBeVisible();
  await expect(guest.getByText(/Đã ghi nhận ngoài app · 25\.000/)).toBeVisible();
  const outsider = await partner.request.get(path + "/expenses");
  expect(outsider.status()).toBe(404);
  expect(await outsider.text()).not.toContain("Nước và dụng cụ QA");
  const [audit] = (await db.query("select count(*)::int n from sportmap.session_expense_actions a "
    + "join sportmap.session_expenses e on e.id=a.expense_id where e.game_id=$1", [path.split("/").at(-1)])).rows;
  expect(audit.n).toBe(4);
}

export async function checkExpenseTransport({ context, path, playerId, db, screenshot }) {
  const page = await context.newPage();
  const unexpectedErrors = [];
  page.on("pageerror", error => unexpectedErrors.push(error.message));
  const expensePath = path + "/expenses";
  try {
    await page.goto(expensePath);
    const composer = page.locator("details").filter({ has: page.locator("summary").filter({ hasText: copy.new }) });
    await composer.locator(":scope > summary").tap();
    const label = "Dụng cụ QA khi mất mạng";
    const amount = "46000";
    await composer.locator("input[name=label]").fill(label);
    await composer.locator("input[name=total]").fill(amount);
    const request = await composer.locator("input[name=request_id]").inputValue();
    const item = await composer.locator("input[name=item_id]").inputValue();
    const save = composer.getByRole("button", { name: copy.save, exact: true });
    const failed = composer.getByRole("alert", { name: "" }).filter({ hasText: copy.error });
    let calls = 0;
    let responseStatus;
    await page.route(url => url.pathname === expensePath, async route => {
      if (route.request().method() !== "POST") return route.continue();
      calls += 1;
      if (calls === 1) return route.abort("internetdisconnected");
      if (calls === 2) {
        const response = await route.fetch({ maxRedirects: 0 });
        responseStatus = response.status();
        await response.dispose();
        return route.abort("internetdisconnected");
      }
      return route.continue();
    });
    const receipt = async () => (await db.query(`select
      (select count(*)::int from sportmap.session_expenses e where e.id=$1) as expenses,
      (select count(*)::int from sportmap.session_expense_actions a where a.expense_id=$1 and a.request_id=$2) as writes,
      (select count(*)::int from sportmap.user_notifications n where n.kind='session_expense_changed' and n.recipient_id=$3
        and n.dedup_key=('expense:'||$1::uuid||':1:'||$3::uuid)) as notices`, [item, request, playerId])).rows[0];
    await save.tap();
    await expect(failed).toBeVisible();
    expect(await receipt()).toEqual({ expenses: 0, writes: 0, notices: 0 });
    await expect(composer.locator("input[name=label]")).toHaveValue(label);
    await expect(composer.locator("input[name=total]")).toHaveValue(amount);
    await save.tap();
    await expect.poll(() => responseStatus).toBe(200);
    await expect.poll(receipt).toEqual({ expenses: 1, writes: 1, notices: 1 });
    await expect(failed).toBeVisible();
    await expect(composer.locator("input[name=request_id]")).toHaveValue(request);
    await expect(composer.locator("input[name=item_id]")).toHaveValue(item);
    await screenshot("expense-network-retry", page);

    await save.tap();
    await expect(page.getByRole("heading", { name: /^Dụng cụ QA khi mất mạng/ })).toHaveCount(1);
    expect(await receipt()).toEqual({ expenses: 1, writes: 1, notices: 1 });
    expect(calls).toBe(3);
    expect(unexpectedErrors).toEqual([]);
  } finally {
    await page.close();
  }
}
