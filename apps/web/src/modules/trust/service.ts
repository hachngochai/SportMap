import "server-only";
import { readCountryConfig } from "@/config/country-flags";

export async function safetyReportsEnabled() {
  return (await readCountryConfig()).safetyReportsEnabled === true;
}
