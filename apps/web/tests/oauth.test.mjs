import assert from "node:assert/strict";
import { test } from "node:test";
import {
  oauthCallbackUrl,
  oauthStartInput,
  readEnabledOAuthProviders,
  validAuthorizeUrl,
} from "../src/modules/auth/oauth.ts";
import { checkGateway } from "../cloudflare-gateway.mjs";

test("oauthStartInput accepts only google/facebook and strips unknown fields", () => {
  assert.equal(oauthStartInput.safeParse({ provider: "google", next: "/my-games" }).success, true);
  assert.equal(oauthStartInput.safeParse({ provider: "facebook" }).success, true);
  assert.equal(oauthStartInput.safeParse({ provider: "github" }).success, false);
  assert.equal(oauthStartInput.safeParse({ provider: "google", extra: 1 }).success, false);
});

test("oauthCallbackUrl sanitizes open redirects via signInDestination", () => {
  assert.equal(
    oauthCallbackUrl("https://sportmap.example.test", "/games/new"),
    "https://sportmap.example.test/auth/callback?next=%2Fgames%2Fnew",
  );
  assert.equal(
    oauthCallbackUrl("https://sportmap.example.test", "//evil.example/phish"),
    "https://sportmap.example.test/auth/callback?next=%2Fmy-games",
  );
  assert.equal(
    oauthCallbackUrl("https://sportmap.example.test", "https://evil.example"),
    "https://sportmap.example.test/auth/callback?next=%2Fmy-games",
  );
});

test("validAuthorizeUrl allows only same-origin Supabase /auth/v1/authorize URLs", () => {
  const base = "https://demo.supabase.co";
  assert.equal(
    validAuthorizeUrl("https://demo.supabase.co/auth/v1/authorize?provider=google", base),
    "https://demo.supabase.co/auth/v1/authorize?provider=google",
  );
  assert.equal(validAuthorizeUrl("https://evil.example/auth/v1/authorize?provider=google", base), null);
  assert.equal(validAuthorizeUrl("https://demo.supabase.co/rest/v1/users", base), null);
  assert.equal(validAuthorizeUrl("javascript:alert(1)", base), null);
});

test("readEnabledOAuthProviders reads Supabase /auth/v1/settings safely", async (t) => {
  t.mock.method(globalThis, "fetch", async () =>
    Response.json({ external: { email: true, google: true, facebook: false } }),
  );
  assert.deepEqual(await readEnabledOAuthProviders("https://demo.supabase.co", "sb_publishable_demo"), {
    google: true,
    facebook: false,
  });
});

test("Cloudflare gateway rate-limits POST /api/auth/oauth fail-closed", async () => {
  const origin = "https://sportmap.example.test";
  let otpChecks = 0;
  const env = {
    APP_ORIGIN: origin,
    DISCOVERY_SOURCE: "database",
    SPORTMAP_RUNTIME: "cloudflare",
    SPORTMAP_PILOT: "true",
    SPORTMAP_AUTH_ENABLED: "true",
    SPORTMAP_DB: { connectionString: "postgres://unused@127.0.0.1:1/unused" },
    SUPABASE_URL: "https://demo.supabase.co",
    SUPABASE_PUBLISHABLE_KEY: "sb_publishable_demo",
    SPORTMAP_OTP_LIMIT: {
      limit: async () => {
        otpChecks += 1;
        return { success: otpChecks === 1 };
      },
    },
  };
  const first = await checkGateway(new Request(origin + "/api/auth/oauth", { method: "POST" }), env);
  assert.equal(first, null);
  const second = await checkGateway(new Request(origin + "/api/auth/oauth", { method: "POST" }), env);
  assert.equal(second?.status, 429);
  assert.equal(otpChecks, 2);
});
