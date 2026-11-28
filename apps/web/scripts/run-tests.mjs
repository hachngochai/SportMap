import { spawnSync } from "node:child_process";
import { readdirSync } from "node:fs";
import { fileURLToPath } from "node:url";

const tests = new URL("../tests/", import.meta.url);
// HTTP and native Postgres suites have their own runtime setup and entry points.
const files = readdirSync(tests).filter(name => name.endsWith(".test.mjs") &&
  !name.endsWith(".native.test.mjs") && name !== "auth-http.test.mjs")
  .sort().map(name => fileURLToPath(new URL(name, tests)));
if (!files.length) throw new Error("No web tests found.");
const result = spawnSync(process.execPath, ["--experimental-strip-types", "--test", ...process.argv.slice(2), ...files], {
  stdio: "inherit",
});
if (result.error) throw result.error;
process.exitCode = result.status ?? 1;
