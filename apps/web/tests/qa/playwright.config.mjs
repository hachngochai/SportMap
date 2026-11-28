import { defineConfig, devices } from "@playwright/test";
import path from "node:path";
import { qaRoot, configPath, readJson, repo } from "./lib.mjs";

const config = await readJson(configPath);
export default defineConfig({
  testDir: ".",
  testMatch: ["browser.spec.mjs","product-browser.spec.mjs"],
  timeout: 45000,
  expect: { timeout: 12000 },
  retries: 0,
  workers: 2,
  fullyParallel: false,
  forbidOnly: true,
  outputDir: path.join(qaRoot, config.target, "browser-artifacts"),
  reporter: [
    ["list"],
    ["json", { outputFile: path.join(qaRoot, config.target, "browser-results.json") }],
    ["junit", { outputFile: path.join(qaRoot, config.target, "browser-results.xml") }],
    ["html", { outputFolder: path.join(qaRoot, config.target, "browser-report"), open: "never" }],
  ],
  use: { baseURL: config.origin, trace: "off", screenshot: "off", video: "off" },
  webServer: config.target === "local" ? {
    command: "node tests/qa/web.mjs", cwd: path.join(repo, "apps/web"), url: config.origin,
    reuseExistingServer: false, timeout: 45000,
  } : undefined,
  projects: [
    { name: "chromium-desktop", use: { ...devices["Desktop Chrome"] } },
    { name: "chromium-mobile", use: { ...devices["Pixel 7"] } },
    { name: "webkit-mobile", use: { ...devices["iPhone 13"] } },
  ],
});
