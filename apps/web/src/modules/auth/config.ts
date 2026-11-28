const authCookieName = "sportmap-auth";

export function hasAuthCookie(cookies: { name: string }[]) {
  return cookies.some(({ name }) => name === authCookieName || name.startsWith(authCookieName + "."));
}

export function authConfig(env = process.env) {
  if (env.SPORTMAP_AUTH_ENABLED !== "true" || env.DISCOVERY_SOURCE !== "database") return null;

  const url = env.SUPABASE_URL ?? env.NEXT_PUBLIC_SUPABASE_URL;
  const key = env.SUPABASE_PUBLISHABLE_KEY ?? env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  const origin = env.APP_ORIGIN;
  if (!url || !key || !origin) throw new Error("SportMap Auth is missing configuration.");

  if (!/^sb_publishable_[a-zA-Z0-9_-]+$/.test(key)) throw new Error("SportMap Auth requires a publishable key.");

  const site = new URL(origin);
  const provider = new URL(url);
  const isLoopback = (hostname: string) => ["localhost", "127.0.0.1", "[::1]"].includes(hostname);
  const allowedProtocol = (target: URL) => target.protocol === "https:"
    || (target.protocol === "http:" && isLoopback(target.hostname));
  if ([site, provider].some((target) =>
    !allowedProtocol(target) || target.username || target.password || target.pathname !== "/" || target.search || target.hash,
  )) {
    throw new Error("SportMap Auth requires valid HTTPS origins outside loopback.");
  }

  return {
    url: provider.origin,
    key,
    origin: site.origin,
    cookieOptions: {
      name: authCookieName,
      httpOnly: true,
      secure: site.protocol === "https:",
      sameSite: "lax" as const,
      path: "/",
    },
  };
}
