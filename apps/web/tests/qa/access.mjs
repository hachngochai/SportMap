import { chromium } from "@playwright/test";
import path from "node:path";
import { qaRoot, readJson, configPath, privateJson } from "./lib.mjs";
export async function acquireAccess() {
  const config = await readJson(configPath);
  if (config.target !== "hosted") throw new Error("Access capture is staging-only.");
  const browser = await chromium.launch({ headless: false });
  try {
    const context = await browser.newContext();
    const page = await context.newPage();
    await page.goto(config.origin);
    console.log("Access login window ready. Enter your existing allowed email and OTP directly in that window.");
    await page.waitForURL(url => url.origin === config.origin && !url.pathname.includes("cdn-cgi"), { timeout: 900000 });
    await page.getByRole("link", { name: "SportMap · Tìm kèo thể thao", exact: true }).waitFor({ timeout: 30000 });
    const state = await context.storageState();
    state.cookies = state.cookies.filter(c => c.domain.replace(/^\./, "") === new URL(config.origin).hostname && /^(CF_|__cf)/.test(c.name));
    state.origins = [];
    if (!state.cookies.some(c => c.name === "CF_Authorization")) throw new Error("No valid Access authorization cookie.");
    await privateJson(path.join(qaRoot, "hosted", "access.json"), state);
    console.log("Saved private Access state for this staging only.");
  } finally { await browser.close(); }
}
