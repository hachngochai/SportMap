import "server-only";
import { readCountryConfig } from "./country-flags";

export async function myGamesFeatures() {
  const flags = await readCountryConfig();
  return { hasInbox: flags.gameInboxEnabled, hasChat: flags.gameChatEnabled, hasCore: flags.coreFeaturesEnabled };
}

export async function coreFeaturesEnabled() {
  return (await readCountryConfig()).coreFeaturesEnabled === true;
}
