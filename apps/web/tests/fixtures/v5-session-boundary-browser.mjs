import { expect } from "@playwright/test";
import { participationVi } from "../../src/i18n/participation-vi.ts";

export async function checkSessionBoundary({ page, login, navigate, press, screenshot, path, hostEmail, otherEmail }) {
  const expensesPath = path + "/expenses";
  const accountPath = "/account";
  const loginFor = next => url => url.pathname === "/login" && url.searchParams.get("next") === next;
  const expenseTitle = /^Nước và dụng cụ QA/;
  await navigate(page, accountPath);
  const second = await page.context().newPage();
  try {
    await second.goto(accountPath);
    await expect(second.getByText(hostEmail, { exact: true })).toBeVisible();
    await second.goto(expensesPath);
    await expect(second.getByRole("heading", { name: expenseTitle })).toBeVisible();
    await page.bringToFront();
    await press(page.locator("header details summary"));
    await press(page.locator("header").getByRole("button", { name: participationVi.auth.signOut, exact: true }));
    await expect(page).toHaveURL(url => url.pathname === "/");

    // The inactive tab must drop the previous session without waiting for focus.
    await expect(second).toHaveURL(loginFor(expensesPath));
    await expect(second.getByRole("heading", { name: expenseTitle })).toHaveCount(0);
    await second.goBack({ waitUntil: "commit" });
    await expect(second).toHaveURL(loginFor(accountPath));
    await expect(second.getByText(hostEmail, { exact: true })).toHaveCount(0);

    await login(page, otherEmail, accountPath);
    await expect(second).toHaveURL(url => url.pathname === accountPath);
    await expect(second.getByText(otherEmail, { exact: true })).toBeVisible();
    await expect(second.getByText(hostEmail, { exact: true })).toHaveCount(0);
    await second.goForward({ waitUntil: "commit" });
    await expect(second).toHaveURL(url => url.pathname === expensesPath);
    await expect(second.getByRole("heading", { name: expenseTitle })).toHaveCount(0);
    const denied = await second.request.get(expensesPath);
    expect(denied.status()).toBe(404);
    expect(await denied.text()).not.toContain("Nước và dụng cụ QA");
    await screenshot("session-invalidated", second);
  } finally {
    await second.close();
  }
}
