import "server-only";
import {cache} from "react";
import {authConfig} from "@/modules/auth/config";
import {edgePublicCache} from "./edge-cache";

const disabled = {enabled: false, live: false, feedback: false, stream: false};

// The capability row is public and identical for every viewer, so it needs no
// session client. A plain fetch avoids building a Supabase client per request.
async function readCapability(config: NonNullable<ReturnType<typeof authConfig>>) {
  const response = await fetch(config.url + "/rest/v1/rpc/sportmap_v6_capability", {
    method: "POST",
    headers: {apikey: config.key, Authorization: "Bearer " + config.key, "Content-Type": "application/json"},
    body: "{}", cache: "no-store", signal: AbortSignal.timeout(4000),
  });
  if (!response.ok) throw new Error("V6 capability unavailable");
  return await response.json() as {version?: unknown; enabled?: unknown; live?: unknown; feedback?: unknown} | null;
}

export const v6Capabilities = cache(async () => {
  if (process.env.SPORTMAP_V6_ENABLED !== "true") return disabled;
  const config = authConfig();
  if (!config) return disabled;
  let data: Awaited<ReturnType<typeof readCapability>>;
  try { data = await edgePublicCache("v6:" + config.url, () => readCapability(config)); }
  catch { return disabled; }
  if (data?.version !== 1 || data.enabled !== true) return disabled;
  return {
    enabled: true,
    live: data.live === true && process.env.SPORTMAP_V6_LIVE_ENABLED === "true",
    stream: process.env.SPORTMAP_V6_LIVE_TRANSPORT !== "periodic",
    feedback: data.feedback === true && process.env.SPORTMAP_V6_FEEDBACK_ENABLED === "true" &&
      /^[A-Za-z0-9_-]{32,128}$/.test(process.env.SPORTMAP_V6_FEEDBACK_SECRET ?? ""),
  };
});
