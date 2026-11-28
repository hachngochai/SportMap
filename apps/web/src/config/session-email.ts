import "server-only";

import { cache } from "react";
import { readCountryConfig } from "./country-flags";

export const sessionEmailEnabled = cache(async () => {
  if (process.env.SPORTMAP_SESSION_EMAIL_ENABLED !== "true" || process.env.DISCOVERY_SOURCE !== "database") return false;
  return (await readCountryConfig()).sessionEmailEnabled === true;
});
