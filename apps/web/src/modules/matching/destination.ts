export const intentPurposes = ["session", "regular", "opponent", "learn-swimming", "open-water-info"] as const;
export type IntentPurpose = (typeof intentPurposes)[number];

export function isIntentPurpose(value: unknown): value is IntentPurpose {
  return intentPurposes.some(purpose => purpose === value);
}

export const isSwimmingInformation = (value: unknown): value is "learn-swimming" | "open-water-info" =>
  value === "learn-swimming" || value === "open-water-info";

// Only preserve supported list filters. Never trust a submitted redirect URL.
export function intentDestination(value: unknown, result?: "saved" | "error") {
  const filters = new URLSearchParams();
  if (typeof value === "string" && value.length <= 400 && /^\/intents(?:\?|$)/.test(value)) {
    const incoming = new URL(value, "https://sportmap.invalid").searchParams;
    for (const key of ["city", "sport"] as const) {
      const item = incoming.get(key);
      if (item && /^[a-z0-9-]{1,80}$/.test(item)) filters.set(key, item);
    }
    const purpose = incoming.get("purpose");
    if (isIntentPurpose(purpose)) filters.set("purpose", purpose);
    if (purpose === "opponent") for (const key of ["format", "intensity"] as const) {
      const term = incoming.get(key);
      if (term && /^[a-z0-9-]{1,40}$/.test(term)) filters.set(key, term);
    }
    if (incoming.get("mine") === "1") filters.set("mine", "1");
    const before = incoming.get("before");
    if (before && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(before)) filters.set("before", before);
  }
  if (result) filters.set(result, "1");
  return "/intents" + (filters.size ? "?" + filters : "");
}
