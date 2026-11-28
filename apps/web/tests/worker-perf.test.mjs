import test from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { readFile } from "node:fs/promises";
import { deflateSync } from "node:zlib";
import worker from "../cloudflare-worker.mjs";
import { parseRequestCookies, readFreshAccessToken } from "../src/modules/auth/cookie-session.ts";
import { clearEdgePublicCache, edgePublicCache } from "../src/config/edge-cache.ts";
import { initializeDatabase, newDatabase } from "./fixtures/db.mjs";

function fakeJwt(exp, extra = {}) {
  const encode = value => Buffer.from(JSON.stringify(value)).toString("base64url");
  return [encode({ alg: "HS256", typ: "JWT" }), encode({ sub: randomUUID(), exp, ...extra }), "sig"].join(".");
}

function tinyPng() {
  const crc = data => {
    let value = 0xffffffff;
    for (const byte of data) {
      value ^= byte;
      for (let bit = 0; bit < 8; bit++) value = value & 1 ? (value >>> 1) ^ 0xedb88320 : value >>> 1;
    }
    return (value ^ 0xffffffff) >>> 0;
  };
  const chunk = (kind, body) => {
    const payload = Buffer.concat([Buffer.from(kind), body]);
    const out = Buffer.alloc(payload.length + 8);
    out.writeUInt32BE(body.length, 0);
    payload.copy(out, 4);
    out.writeUInt32BE(crc(payload), out.length - 4);
    return out;
  };
  return Buffer.concat([
    Buffer.from("89504e470d0a1a0a", "hex"),
    chunk("IHDR", Buffer.from("00000001000000010802000000", "hex")),
    chunk("IDAT", deflateSync(Buffer.from([0, 17, 192, 44]))),
    chunk("IEND", Buffer.alloc(0)),
  ]);
}

test("readFreshAccessToken parses single, chunked and plain cookies while rejecting stale or invalid tokens", () => {
  const now = 1_800_000_000;
  const freshJwt = fakeJwt(now + 600);
  const encoded = "base64-" + Buffer.from(JSON.stringify({ access_token: freshJwt, expires_at: now + 600 })).toString("base64url");

  assert.equal(readFreshAccessToken(parseRequestCookies(`other=1; sportmap-auth=${encoded}`), 90, now), freshJwt);

  const split = Math.floor(encoded.length / 2);
  const chunkedHeader = `sportmap-auth.1=${encoded.slice(split)}; sportmap-auth.0=${encoded.slice(0, split)}`;
  assert.equal(readFreshAccessToken(parseRequestCookies(chunkedHeader), 90, now), freshJwt);

  assert.equal(readFreshAccessToken(parseRequestCookies(`sportmap-auth.0=${encoded.slice(0, split)}; sportmap-auth.2=tail`), 90, now), null);

  const plainJson = encodeURIComponent(JSON.stringify({ access_token: freshJwt, expires_at: now + 600 }));
  assert.equal(readFreshAccessToken(parseRequestCookies(`sportmap-auth=${plainJson}`), 90, now), freshJwt);

  const nearExpiryJwt = fakeJwt(now + 60);
  const nearExpiryCookie = "base64-" + Buffer.from(JSON.stringify({ access_token: nearExpiryJwt })).toString("base64url");
  assert.equal(readFreshAccessToken([{ name: "sportmap-auth", value: nearExpiryCookie }], 90, now), null);

  const clampedSession = "base64-" + Buffer.from(JSON.stringify({ access_token: freshJwt, expires_at: now + 30 })).toString("base64url");
  assert.equal(readFreshAccessToken([{ name: "sportmap-auth", value: clampedSession }], 90, now), null);

  const nonJwt = "base64-" + Buffer.from(JSON.stringify({ access_token: "not-a-jwt", expires_at: now + 600 })).toString("base64url");
  assert.equal(readFreshAccessToken([{ name: "sportmap-auth", value: nonJwt }], 90, now), null);
  assert.equal(readFreshAccessToken([{ name: "sportmap-auth", value: "base64-not-valid" }], 90, now), null);
});

test("edgePublicCache bypasses when disabled, caches resolved values and never caches rejections", async () => {
  clearEdgePublicCache();
  let calls = 0;
  assert.equal(await edgePublicCache("k1", async () => ++calls, { enabled: false }), 1);
  assert.equal(await edgePublicCache("k1", async () => ++calls, { enabled: false }), 2);

  assert.equal(await edgePublicCache("k2", async () => ++calls, { enabled: true, ttlMs: 5_000 }), 3);
  assert.equal(await edgePublicCache("k2", async () => ++calls, { enabled: true, ttlMs: 5_000 }), 3);

  await assert.rejects(
    edgePublicCache("k-fail", async () => { calls++; throw new Error("boom"); }, { enabled: true, ttlMs: 5_000 }),
    /boom/,
  );
  assert.equal(await edgePublicCache("k-fail", async () => ++calls, { enabled: true, ttlMs: 5_000 }), 5);

  const originalNow = Date.now;
  try {
    let fakeTime = originalNow();
    Date.now = () => fakeTime;
    clearEdgePublicCache();
    assert.equal(await edgePublicCache("k-ttl", async () => ++calls, { enabled: true, ttlMs: 1_000 }), 6);
    fakeTime += 500;
    assert.equal(await edgePublicCache("k-ttl", async () => ++calls, { enabled: true, ttlMs: 1_000 }), 6);
    fakeTime += 600;
    assert.equal(await edgePublicCache("k-ttl", async () => ++calls, { enabled: true, ttlMs: 1_000 }), 7);
  } finally {
    Date.now = originalNow;
    clearEdgePublicCache();
  }
});

test("Worker answers private avatar GETs and live snapshots at the edge for fresh tokens", async t => {
  const origin = "https://sportmap.example.test";
  const auth = "https://auth.example.test";
  const env = {
    APP_ORIGIN: origin,
    DISCOVERY_SOURCE: "database",
    SPORTMAP_RUNTIME: "cloudflare",
    SPORTMAP_PILOT: "true",
    SPORTMAP_DB: {},
    SPORTMAP_AUTH_ENABLED: "true",
    SPORTMAP_AVATAR_ENABLED: "true",
    SUPABASE_URL: auth,
    SUPABASE_PUBLISHABLE_KEY: "sb_publishable_test",
    SPORTMAP_V6_ENABLED: "true",
    SPORTMAP_V6_LIVE_ENABLED: "true",
    SPORTMAP_SEARCH_LIMIT: { limit: async () => ({ success: true }) },
  };
  const png = tinyPng();
  const futureExp = Math.floor(Date.now() / 1000) + 600;
  const token = fakeJwt(futureExp);
  const cookie = "sportmap-auth=base64-" + Buffer.from(JSON.stringify({ access_token: token, refresh_token: "r", expires_at: futureExp })).toString("base64url");
  let refreshCalls = 0;
  let avatarCalls = 0;
  let liveCalls = 0;

  t.mock.method(globalThis, "fetch", async (input, options) => {
    const url = new URL(input);
    if (url.pathname === "/auth/v1/token") {
      refreshCalls++;
      return Response.json({});
    }
    if (url.href === auth + "/functions/v1/sportmap-avatar") {
      avatarCalls++;
      assert.equal(new Headers(options.headers).get("authorization"), "Bearer " + token);
      return new Response(png, { status: 200, headers: { "Content-Type": "image/png" } });
    }
    if (url.href === auth + "/rest/v1/rpc/sportmap_v6_live_snapshot") {
      liveCalls++;
      assert.equal(new Headers(options.headers).get("authorization"), "Bearer " + token);
      return Response.json({
        status: "ok", observedAt: 10, unread: 1, access: true,
        revision: "r1", rights: null, latest: null, inbox: null, catalog: null, slots: null,
      });
    }
    throw new Error("Unexpected upstream URL: " + url.href);
  });

  const unauth = await worker.fetch(new Request(origin + "/api/profile/avatar"), env, {});
  assert.equal(unauth.status, 401);
  assert.match(unauth.headers.get("cache-control"), /private, no-store/);

  const avatar = await worker.fetch(new Request(origin + "/api/profile/avatar", { headers: { Cookie: cookie } }), env, {});
  assert.equal(avatar.status, 200);
  const etag = avatar.headers.get("etag");
  assert.ok(etag);
  assert.equal(avatar.headers.get("vary"), "Cookie");
  assert.match(avatar.headers.get("cache-control"), /private, no-cache, max-age=0, must-revalidate/);
  assert.equal(avatar.headers.get("x-frame-options"), "DENY");
  assert.deepEqual(Buffer.from(await avatar.arrayBuffer()), png);

  const revalidated = await worker.fetch(new Request(origin + "/api/profile/avatar", {
    headers: { Cookie: cookie, "If-None-Match": etag },
  }), env, {});
  assert.equal(revalidated.status, 304);
  assert.equal((await revalidated.arrayBuffer()).byteLength, 0);

  const live = await worker.fetch(new Request(origin + "/api/live", {
    method: "POST",
    headers: { Origin: origin, Cookie: cookie },
    body: '{"scope":"inbox","target":null,"cards":[]}',
  }), env, {});
  assert.equal(live.status, 200);
  assert.equal((await live.json()).value.unread, 1);

  assert.equal(refreshCalls, 0);
  assert.equal(avatarCalls, 2);
  assert.equal(liveCalls, 1);
});

test("Worker handles places, play-area and recommendations at the edge", async t => {
  clearEdgePublicCache();
  const origin = "https://sportmap.example.test";
  const auth = "https://auth.example.test";
  const env = {
    APP_ORIGIN: origin,
    DISCOVERY_SOURCE: "database",
    DISCOVERY_COUNTRY_CODE: "VN",
    SPORTMAP_RUNTIME: "cloudflare",
    SPORTMAP_PILOT: "true",
    SPORTMAP_DB: { connectionString: "postgres://unused@127.0.0.1:1/unused" },
    SPORTMAP_AUTH_ENABLED: "true",
    SPORTMAP_V6_ENABLED: "true",
    SPORTMAP_SESSION_LOCATIONS_ENABLED: "true",
    SUPABASE_URL: auth,
    SUPABASE_PUBLISHABLE_KEY: "sb_publishable_test",
    SPORTMAP_SEARCH_LIMIT: { limit: async () => ({ success: true }) },
  };
  const futureExp = Math.floor(Date.now() / 1000) + 600;
  const userId = randomUUID();
  const token = fakeJwt(futureExp, { sub: userId });
  const cookie = "sportmap-auth=base64-" + Buffer.from(JSON.stringify({ access_token: token, refresh_token: "r", expires_at: futureExp })).toString("base64url");
  const revision = "a".repeat(32);

  // Prime country-flags isolate cache so the unit test needs no live socket for readFlags.
  const flagsKey = "country-flags:VN:" + JSON.stringify({
    wantGroups: false, wantGroupPhotos: false, wantSessionEmail: false,
    wantSessionLocations: true, wantAa: false, wantSearchV2: false,
  });
  await edgePublicCache(flagsKey, async () => [{ sessionLocationVersion: 1 }], { enabled: true });

  t.mock.method(globalThis, "fetch", async (input, options) => {
    const url = new URL(input);
    if (url.href === auth + "/auth/v1/user") {
      assert.equal(new Headers(options.headers).get("authorization"), "Bearer " + token);
      return Response.json({ id: userId });
    }
    if (url.href === auth + "/rest/v1/rpc/sportmap_account_access") return Response.json(true);
    if (url.href === auth + "/rest/v1/rpc/sportmap_v6_capability") return Response.json({ version: 1, enabled: true });
    if (url.href === auth + "/rest/v1/rpc/sportmap_v6_recommendation_context") {
      return Response.json({ revision, city: "ho-chi-minh-city", sportIds: ["badminton"], eligible: true, personalize: true, catalogRevision: "7" });
    }
    if (url.href === auth + "/rest/v1/rpc/sportmap_v6_recommendations") {
      return Response.json({ status: "ok", results: [] });
    }
    throw new Error("Unexpected upstream URL: " + url.href);
  });

  const placesNonJson = await worker.fetch(new Request(origin + "/api/discovery/places", { method: "POST", body: '"q"' }), env, {});
  assert.equal(placesNonJson.status, 415);

  const placesShort = await worker.fetch(new Request(origin + "/api/discovery/places", {
    method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify("a"),
  }), env, {});
  assert.equal(placesShort.status, 400);
  assert.deepEqual(await placesShort.json(), { error: "invalid_search" });

  const badArea = await worker.fetch(new Request(origin + "/api/discovery/play-area", {
    method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify("not-a-cell"),
  }), env, {});
  assert.equal(badArea.status, 400);
  assert.deepEqual(await badArea.json(), { error: "invalid_area" });

  const recNoOrigin = await worker.fetch(new Request(origin + "/api/discovery/recommendations", {
    method: "POST", headers: { Cookie: cookie }, body: JSON.stringify({ revision }),
  }), env, {});
  assert.equal(recNoOrigin.status, 403);
  assert.match(recNoOrigin.headers.get("cache-control"), /private, no-store/);
  assert.equal(recNoOrigin.headers.get("vary"), "Cookie");

  const recNoCookie = await worker.fetch(new Request(origin + "/api/discovery/recommendations", {
    method: "POST", headers: { Origin: origin }, body: JSON.stringify({ revision }),
  }), env, {});
  assert.equal(recNoCookie.status, 403);

  const recInvalidBody = await worker.fetch(new Request(origin + "/api/discovery/recommendations", {
    method: "POST", headers: { Origin: origin, Cookie: cookie }, body: JSON.stringify({ revision: "short" }),
  }), env, {});
  assert.equal(recInvalidBody.status, 400);
  assert.deepEqual(await recInvalidBody.json(), { error: "invalid_search" });
  assert.match(recInvalidBody.headers.get("cache-control"), /private, no-store/);

  const recOk = await worker.fetch(new Request(origin + "/api/discovery/recommendations", {
    method: "POST", headers: { Origin: origin, Cookie: cookie }, body: JSON.stringify({ revision }),
  }), env, {});
  assert.equal(recOk.status, 200);
  assert.match(recOk.headers.get("cache-control"), /private, no-store/);
  assert.equal(recOk.headers.get("vary"), "Cookie");
  assert.deepEqual(await recOk.json(), { results: [], hasMore: false, catalogRevision: "7" });
  clearEdgePublicCache();
});

test("Free-tier page snapshot RPCs enforce grants, gate account access, match shapes and roll back cleanly", async () => {
  const db = newDatabase();
  await initializeDatabase(db);
  try {
    await db.exec("update sportmap.aa_capability set ready = true, profile_policy = true, search_ready = true");
    const userId = randomUUID();
    await db.query("insert into auth.users(id, email) values ($1, 'snapshot@example.test')", [userId]);

    const privileges = await db.query(`
      select
        has_function_privilege('anon', 'public.sportmap_my_games_snapshot(boolean, boolean)', 'execute') as anon_games,
        has_function_privilege('sportmap_discovery_reader', 'public.sportmap_my_games_snapshot(boolean, boolean)', 'execute') as reader_games,
        has_function_privilege('anon', 'public.sportmap_my_account_snapshot(boolean, boolean, boolean, boolean, boolean, boolean, boolean)', 'execute') as anon_account,
        has_function_privilege('sportmap_discovery_reader', 'public.sportmap_my_account_snapshot(boolean, boolean, boolean, boolean, boolean, boolean, boolean)', 'execute') as reader_account,
        has_function_privilege('anon', 'public.sportmap_my_inbox_snapshot(bigint, bigint, boolean)', 'execute') as anon_inbox,
        has_function_privilege('sportmap_discovery_reader', 'public.sportmap_my_inbox_snapshot(bigint, bigint, boolean)', 'execute') as reader_inbox,
        has_function_privilege('authenticated', 'public.sportmap_my_games_snapshot(boolean, boolean)', 'execute') as auth_games,
        has_function_privilege('authenticated', 'public.sportmap_my_account_snapshot(boolean, boolean, boolean, boolean, boolean, boolean, boolean)', 'execute') as auth_account,
        has_function_privilege('authenticated', 'public.sportmap_my_inbox_snapshot(bigint, bigint, boolean)', 'execute') as auth_inbox
    `);
    assert.deepEqual(privileges.rows[0], {
      anon_games: false, reader_games: false,
      anon_account: false, reader_account: false,
      anon_inbox: false, reader_inbox: false,
      auth_games: true, auth_account: true, auth_inbox: true,
    });

    await db.transaction(async tx => {
      await tx.exec("set local role authenticated");
      await tx.query("select set_config('request.jwt.claim.sub', $1, true)", [userId]);
      const saved = await tx.query(
        "select public.sportmap_save_discovery_profile_v5('ho-chi-minh-city','profile','weekend','social',array['badminton'],'Gần công viên','Người thử','Thích đánh đôi','{\"badminton\":\"intermediate\"}'::jsonb,'v1:14335:4789','{}'::jsonb,'{}'::jsonb,null) as status",
      );
      assert.equal(saved.rows[0].status, "saved");

      const account = (await tx.query(
        "select public.sportmap_my_account_snapshot(true, true, true, true, true, true, true) as value",
      )).rows[0].value;
      assert.equal(account.profile.city_id, "ho-chi-minh-city");
      assert.equal(account.profile.private_area_note, "Gần công viên");
      assert.deepEqual(account.profile.sports, ["badminton"]);
      assert.equal(account.details.display_name, "Người thử");
      assert.equal(account.details.has_avatar, false);
      assert.equal(account.mode, "profile");
      assert.equal(account.area, "v1:14335:4789");
      assert.deepEqual(account.domains, { badminton: [] });
      assert.ok(account.trust && typeof account.trust.attended === "number");

      const games = (await tx.query(
        "select public.sportmap_my_games_snapshot(true, true) as value",
      )).rows[0].value;
      assert.deepEqual(games.mine, []);
      assert.deepEqual(games.hosted, []);
      assert.deepEqual(games.games, []);
      assert.deepEqual(games.offers, []);
      assert.deepEqual(games.positions, []);
      assert.deepEqual(games.pairs, []);
      assert.equal(games.ratingReviews, null);
      assert.equal(games.hostCyclingEntries, null);

      const inbox = (await tx.query(
        "select public.sportmap_my_inbox_snapshot(null, null, false) as value",
      )).rows[0].value;
      assert.deepEqual(inbox.gamePage, { items: [], older: null });
      assert.deepEqual(inbox.updates, { items: [], older: null });
      assert.deepEqual(inbox.conversations, []);
      assert.equal(inbox.feedback, null);
      assert.equal(inbox.waitlistOffers, null);
      assert.equal(inbox.waitlistPairs, null);
    });

    // Without a JWT subject (sportmap_account_access() = false), all snapshots return null.
    await db.transaction(async tx => {
      await tx.exec("set local role authenticated");
      await tx.query("select set_config('request.jwt.claim.sub', '', true)");
      const gated = (await tx.query(`
        select
          public.sportmap_my_games_snapshot(true, true) as games,
          public.sportmap_my_account_snapshot(true, true, true, true, true, true, true) as account,
          public.sportmap_my_inbox_snapshot(null, null, false) as inbox
      `)).rows[0];
      assert.deepEqual(gated, { games: null, account: null, inbox: null });
    });

    const rollbackSql = await readFile(
      new URL("../../../supabase/rollback/20261124000100_free_tier_page_snapshots.sql", import.meta.url),
      "utf8",
    );
    await db.exec(rollbackSql);
    const remaining = await db.query(`
      select proname from pg_proc p join pg_namespace n on n.oid = p.pronamespace
      where n.nspname = 'public' and proname in (
        'sportmap_my_games_snapshot', 'sportmap_my_account_snapshot', 'sportmap_my_inbox_snapshot'
      )
    `);
    assert.equal(remaining.rows.length, 0);
  } finally {
    await db.close();
  }
});
