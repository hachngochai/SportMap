const flags = process.argv.slice(2);
const apply = flags.includes("--apply");
const local = flags.includes("--local");

function configuration() {
  if (flags.length !== new Set(flags).size || flags.some((flag) => flag !== "--apply" && flag !== "--local")) {
    throw new Error("Usage: node scripts/cleanup-media.mjs [--apply] [--local]");
  }
  let url;
  try {
    url = new URL(process.env.SPORTMAP_MEDIA_SUPABASE_URL ?? "");
  } catch {
    throw new Error("Set SPORTMAP_MEDIA_SUPABASE_URL to the exact project origin.");
  }
  const ref = process.env.SPORTMAP_MEDIA_PROJECT_REF ?? "";
  const correctTarget = local
    ? url.protocol === "http:" && url.hostname === "127.0.0.1" && url.port !== ""
    : /^[a-z0-9]{20}$/.test(ref) && url.origin === `https://${ref}.supabase.co`;
  if (!correctTarget || url.username || url.password || url.pathname !== "/" || url.search || url.hash) {
    throw new Error("The configured origin does not match the selected cleanup target.");
  }
  const key = process.env.SPORTMAP_MEDIA_PUBLISHABLE_KEY ?? "";
  const token = process.env.SPORTMAP_AVATAR_CLEANUP_TOKEN ?? "";
  if (!/^sb_publishable_[a-zA-Z0-9_-]+$/.test(key) || !/^[a-f0-9]{64}$/.test(token)) {
    throw new Error("Configure the publishable key and the separate 64-character cleanup token.");
  }
  return { url, key, token };
}

try {
  const { url, key, token } = configuration();
  if (apply) {
    let result;
    try {
      result = await fetch(new URL("/functions/v1/sportmap-avatar", url), {
        method: "POST",
        headers: { apikey: key, "X-Avatar-Cleanup": token },
        redirect: "error",
        signal: AbortSignal.timeout(30_000),
      });
    } catch {
      throw new Error("Media cleanup request failed before receiving an HTTP status.");
    }
    await result.body?.cancel();
    if (result.status !== 204) throw new Error(`Media cleanup returned HTTP ${result.status}.`);
    console.log("Media cleanup completed.");
  } else {
    console.log("Media cleanup configuration validated. Use --apply to submit the request.");
  }
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
}
