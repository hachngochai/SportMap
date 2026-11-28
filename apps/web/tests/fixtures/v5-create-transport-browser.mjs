import { expect } from "@playwright/test";
import { participationVi } from "../../src/i18n/participation-vi.ts";

export async function checkCreateTransport({ context, db, name, screenshot }) {
  const page = await context.newPage();
  const path = "/games/new?venue=sample-binh-thanh";
  const unexpectedErrors = [];
  page.on("pageerror", error => unexpectedErrors.push(error.message));
  try {
    await page.goto(path);
    await page.locator("select[name=target_sport_id]").selectOption("football");
    const form = page.locator("#creation-form");
    const id = await form.locator("input[name=request_id]").inputValue();
    const gameId = "game-" + id;
    const title = "Tạo lại sau mất mạng QA " + name;
    const [time] = (await db.query(`select to_char((now()+interval '4 days') at time zone 'Asia/Ho_Chi_Minh','YYYY-MM-DD"T"HH24:MI') as start`)).rows;
    await form.locator("input[name=game_name]").fill(title);
    await form.locator("input[name=local_start]").fill(time.start);
    await form.locator("textarea[name=description]").fill("Dữ liệu gõ trên mobile giữ qua lần thử lại.");
    const button = form.getByRole("button", { name: participationVi.create.submit, exact: true });
    const error = form.getByRole("alert").filter({ hasText: participationVi.create.messages.error });
    let calls = 0;
    let firstResponseStatus;
    await page.route(url => url.pathname === "/games/new", async route => {
      if (route.request().method() !== "POST") return route.continue();
      calls += 1;
      if (calls === 1) return route.abort("internetdisconnected");
      if (calls === 2) {
        const response = await route.fetch({ maxRedirects: 0 });
        firstResponseStatus = response.status();
        await response.dispose();
        return route.abort("internetdisconnected");
      }
      return route.continue();
    });
    const count = async () => (await db.query("select count(*)::int as n from sportmap.games where title_vi=$1", [title])).rows[0].n;
    await button.tap();
    await expect(error).toBeVisible();
    await expect(button).toBeEnabled();
    expect(calls).toBe(1);
    expect(await count()).toBe(0);
    await expect(form.locator("input[name=game_name]")).toHaveValue(title);
    await expect(form.locator("input[name=local_start]")).toHaveValue(time.start);
    await expect(form.locator("textarea[name=description]")).toHaveValue("Dữ liệu gõ trên mobile giữ qua lần thử lại.");
    await screenshot("create-network-retry", page);

    await button.tap();
    await expect.poll(() => firstResponseStatus).toBe(200);
    await expect.poll(count).toBe(1);
    await expect(error).toBeVisible();
    await expect(button).toBeEnabled();
    await expect(form.locator("input[name=request_id]")).toHaveValue(id);

    await button.tap();
    await expect(page).toHaveURL(url => url.pathname === "/games/" + gameId);
    await expect(page.getByRole("heading", { name: title, exact: true })).toBeVisible();
    expect(calls).toBe(3);
    expect(await count()).toBe(1);
    const [receipt] = (await db.query(`select outcome from sportmap.session_write_receipts where request_id=$1`, [id])).rows;
    expect(receipt?.outcome).toBe("created");
    expect(unexpectedErrors).toEqual([]);
  } finally {
    await page.close();
  }
}
