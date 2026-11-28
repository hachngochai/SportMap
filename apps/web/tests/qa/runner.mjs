import fs from "node:fs/promises";
import path from "node:path";
import { spawn } from "node:child_process";
import { parseArgs } from "node:util";
import { prepareLocal, provision } from "./prepare.mjs";
import { configPath, readJson, safeFailure, load, qaRoot } from "./lib.mjs";
import { QaBlockedError } from "./blocked.mjs";

const operation = process.argv[2];
async function main() {
  if (operation === "prepare") {
    const config = process.env.SPORTMAP_QA_CONFIG ? await readJson(configPath) : await prepareLocal();
    await provision(config);
    const { seedFixtures } = await import("./seed.mjs");
    await seedFixtures();
    if (config.target === "hosted") {
      const { seedHostedProfiles } = await import("./hosted-profiles.mjs");
      await seedHostedProfiles();
    }
  } else if (operation === "sessions") {
    const { prepareSessions } = await import("./sessions.mjs");
    await prepareSessions();
  } else if (operation === "core") {
    const { runCore } = await import("./core.mjs");
    await runCore();
  } else if (operation === "browser") {
    const child = spawn("pnpm", ["--filter", "@sportmap/web", "exec", "playwright", "test", "--config", "tests/qa/playwright.config.mjs"], { stdio: "inherit", env: process.env });
    await new Promise((resolve, reject) => child.once("error", reject).once("exit", code => code === 0 ? resolve() : reject(new Error("Playwright assertions failed."))));
  } else if (operation === "access") {
    const { acquireAccess } = await import("./access.mjs");
    await acquireAccess();
  } else if (operation === "load:local" || operation === "staging:load") {
    const { runLoad } = await import("./load.mjs");
    const state = await load();
    if (operation === "load:local") {
      if (state.config.target !== "local") throw new Error("Local load command refuses hosted config.");
      const { withLocalWeb } = await import("./local-web.mjs");
      await withLocalWeb(runLoad);
    } else {
      if (state.config.target !== "hosted") throw new Error("Hosted load requires hosted config.");
      await runLoad();
    }
  } else if (operation === "staging:workflow") {
    const { hostedWorkflow } = await import("./hosted-workflow.mjs");
    await hostedWorkflow();
  } else if (operation === "v5:smoke") {
    const file = process.env.SPORTMAP_V5_SMOKE_CONFIG;
    if (!file) throw new QaBlockedError("Provide the private config for the isolated V5 hosted QA project.");
    const { runV5ReleaseSmoke } = await import("./v5-release-smoke.mjs");
    const output = path.join(qaRoot, "v5", "release-smoke-hosted", new Date().toISOString().replaceAll(":", "-"));
    console.log(JSON.stringify(await runV5ReleaseSmoke(await readJson(file), "hosted", output)));
  } else if (operation === "staging:smoke") {
    if (!process.env.SPORTMAP_QA_CONFIG) throw new Error("Provide the private hosted config.");
    const { runHostedSmoke } = await import("./hosted.mjs");
    await runHostedSmoke();
  } else if (operation === "staging:media") {
    if (!process.env.SPORTMAP_QA_CONFIG) throw new Error("Provide the private hosted config.");
    const { runHostedMediaSmoke } = await import("./media-smoke.mjs");
    await runHostedMediaSmoke();
  } else if (operation === "cleanup") {
    const { cleanup } = await import("./cleanup.mjs");
    await cleanup();
  } else if (operation === "report") {
    const { report } = await import("./report.mjs");
    await report();
  } else {
    throw new Error("Use prepare, sessions, core, browser, access, load:local, v5:smoke, staging:smoke, staging:media, staging:load, report or cleanup.");
  }
}
try { await main(); } catch (error) {
  console.error(JSON.stringify({ status: error.code === "QA_BLOCKED" ? "BLOCKED" : "FAIL", ...safeFailure(error) }));
  process.exitCode = error.code === "QA_BLOCKED" ? 2 : 1;
}
