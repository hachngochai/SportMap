import { defineCloudflareConfig } from "@opennextjs/cloudflare";

export default {
  ...defineCloudflareConfig(),
  // The Windows Worker bundle needs Webpack's standalone module layout.
  ...(process.platform === "win32" && { buildCommand: "pnpm exec next build --webpack" }),
};
