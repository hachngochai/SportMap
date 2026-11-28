// OpenNext replaces global fetch when it handles its first HTTP request.
const workerFetch = globalThis.fetch.bind(globalThis);

export async function runScheduledMediaCleanup(controller, env, request = workerFetch) {
  if (controller.cron !== "*/5 * * * *" || env.SPORTMAP_MEDIA_CLEANUP_ENABLED !== "true") return;
  const ref = env.SPORTMAP_MEDIA_PROJECT_REF;
  const key = env.SUPABASE_PUBLISHABLE_KEY;
  const token = env.SPORTMAP_AVATAR_CLEANUP_TOKEN;
  if (!/^[a-z0-9]{20}$/.test(ref ?? "") || env.SUPABASE_URL !== `https://${ref}.supabase.co`
    || !/^sb_publishable_[a-zA-Z0-9_-]+$/.test(key ?? "") || !/^[a-f0-9]{64}$/.test(token ?? "")) {
    throw new Error("Invalid media cleanup configuration");
  }
  let response;
  try {
    response = await request(env.SUPABASE_URL + "/functions/v1/sportmap-avatar", {
      method: "POST",
      headers: { apikey: key, "X-Avatar-Cleanup": token },
      redirect: "manual",
      signal: AbortSignal.timeout(30_000),
    });
  } catch (error) {
    const reason = String(error?.message ?? "");
    const kind = error?.name === "TimeoutError" ? "timeout"
      : /illegal invocation/i.test(reason) ? "invocation"
      : /redirect/i.test(reason) ? "redirect"
      : /request context|different request|i\/o object/i.test(reason) ? "context"
      : /dns|resolve|certificate|connection/i.test(reason) ? "connection"
      : "transport";
    console.error("SportMap media cleanup", kind);
    throw new Error("Media cleanup request failed");
  }
  await response.body?.cancel().catch(() => {});
  if (response.status !== 204) throw new Error("Media cleanup HTTP " + response.status);
  console.info("SportMap media cleanup completed");
}
