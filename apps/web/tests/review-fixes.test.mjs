import {compatibilityReasons,compatibilityScore,rankVisiblePlayers} from "../src/modules/players/compatibility.ts";
import {nextRadarRefresh} from "../src/modules/players/radar-types.ts";
import {checkGateway} from "../cloudflare-gateway.mjs";
import {runScheduledMediaCleanup} from "../cloudflare-media-cleanup.mjs";
import assert from "node:assert/strict";
import {test} from "node:test";
import {createServer} from "node:net";
import {once} from "node:events";
import {mapProviderId,resolveMapProvider,validateLeafletTileUrl} from "../src/modules/map/providers/registry.ts";
import {venueCandidate,preferredCandidate} from "../src/modules/map/venue-import.ts";
import {localPortIsListening} from "../../../scripts/check-local-port.mjs";

test("scheduled media cleanup is opt-in, target-bound and reports HTTP failures", async t => {
  t.mock.method(console, "info", () => {});
  t.mock.method(console, "error", () => {});
  const ref = "abcdefghijklmnopqrst";
  const env = { SPORTMAP_MEDIA_CLEANUP_ENABLED: "true", SPORTMAP_MEDIA_PROJECT_REF: ref,
    SUPABASE_URL: "https://" + ref + ".supabase.co", SUPABASE_PUBLISHABLE_KEY: "sb_publishable_fixture",
    SPORTMAP_AVATAR_CLEANUP_TOKEN: "a".repeat(64) };
  const controller = { cron: "*/5 * * * *" };
  const request = t.mock.fn(async () => new Response(null, { status: 204 }));
  await runScheduledMediaCleanup(controller, { ...env, SPORTMAP_MEDIA_CLEANUP_ENABLED: "false" }, request);
  await runScheduledMediaCleanup({ cron: "* * * * *" }, env, request);
  await assert.rejects(runScheduledMediaCleanup(controller, { ...env, SUPABASE_URL: "https://example.test" }, request), /Invalid media cleanup/);
  assert.equal(request.mock.callCount(), 0);
  await runScheduledMediaCleanup(controller, env, request);
  const [[url, options]] = request.mock.calls.map(call => call.arguments);
  assert.equal(url, env.SUPABASE_URL + "/functions/v1/sportmap-avatar");
  assert.equal(options.method, "POST");
  assert.equal(options.redirect, "manual");
  assert.equal(options.headers["X-Avatar-Cleanup"], env.SPORTMAP_AVATAR_CLEANUP_TOKEN);
  await assert.rejects(runScheduledMediaCleanup(controller, env, async () => new Response(null, { status: 401 })), /HTTP 401/);
  await assert.rejects(runScheduledMediaCleanup(controller, env, async () => Response.redirect("https://example.test")), /HTTP 302/);
  await assert.rejects(runScheduledMediaCleanup(controller, env, async () => { throw Error(env.SPORTMAP_AVATAR_CLEANUP_TOKEN); }), /^Error: Media cleanup request failed$/);
});

test("Cloudflare gateway checks pilot bindings, host, size and separate rate limits", async t => {
  const logs = t.mock.method(console, "error", () => {});
  const origin = "https://pilot.example.test";
  const request = (path, options = {}) => new Request(origin + path, options);
  const keys = [];
  const search = { limit: async ({ key }) => { keys.push(key); return { success: false }; } };
  const env = {
    DISCOVERY_SOURCE: "database", APP_ORIGIN: origin, SPORTMAP_DB: {},
    SPORTMAP_RUNTIME: "cloudflare", SPORTMAP_PILOT: "true", SPORTMAP_AUTH_ENABLED: "true",
    SUPABASE_URL: "https://project.example.test", SUPABASE_PUBLISHABLE_KEY: "sb_publishable_fixture",
    SPORTMAP_SEARCH_LIMIT: search, SPORTMAP_OTP_LIMIT: { limit: async () => ({ success: true }) },
  };
  assert.equal(await checkGateway(request("/"), env), null);
  assert.equal((await checkGateway(request("/"), { ...env, SPORTMAP_DB: undefined })).status, 503);
  assert.equal((await checkGateway(new Request("https://wrong.example.test/"), env)).status, 421);
  assert.equal((await checkGateway(request("/api/discovery/places", { method: "POST", headers: { "Content-Length": "4097" } }), env)).status, 413);
  const limited = await checkGateway(request("/api/discovery/%67ames/", {
    method: "POST", headers: { "CF-Connecting-IP": "192.0.2.1", "X-Forwarded-For": "192.0.2.2" },
  }), env);
  assert.equal(limited.status, 429);
  assert.equal(limited.headers.get("Retry-After"), "10");
  assert.equal(limited.headers.get("Cache-Control"), "no-store");
  assert.deepEqual(keys, ["192.0.2.1"]);
  assert.equal((await checkGateway(request("/api/discovery/venues", {
    method: "POST", headers: { "CF-Connecting-IP": "192.0.2.1" },
  }), env)).status, 429);
  assert.deepEqual(keys, ["192.0.2.1", "192.0.2.1"]);
  assert.equal((await checkGateway(request("/api/profile/avatar", {
    method: "PUT", headers: { "Content-Length": "307201" },
  }), env)).status, 413);
  assert.equal((await checkGateway(request("/api/profile/avatar/", {
    method: "DELETE", headers: { "CF-Connecting-IP": "192.0.2.1" },
  }), env)).status, 429);
  assert.equal(await checkGateway(request("/api/profile/avatar"), env), null);
  assert.equal((await checkGateway(request("/api/profile/gallery/%32", {
    method: "PUT", headers: { "Content-Length": "307201" },
  }), env)).status, 413);
  assert.equal((await checkGateway(request("/api/profile/gallery/3", { method: "DELETE" }), env)).status, 429);
  assert.equal(await checkGateway(request("/api/profile/gallery/1"), env), null);
  assert.equal((await checkGateway(request("/api/games/fixture/cover", {
    method: "PUT", headers: { "Content-Length": "614401" },
  }), env)).status, 413);
  assert.equal((await checkGateway(request("/api/games/fixture/cover", { method: "DELETE" }), env)).status, 429);
  assert.equal(await checkGateway(request("/api/games/fixture/cover"), env), null);
  const version = "00000000-0000-4000-8000-000000000001";
  assert.equal((await checkGateway(request("/admin",{method:"POST"}),env)).status,429);
  assert.equal((await checkGateway(request("/%6doderation/",{method:"POST"}),env)).status,429);
  assert.equal(await checkGateway(request("/moderation"),env),null);
  assert.equal((await checkGateway(request("/api/games/fixture/public-cover/" + version), env)).status, 429);
  assert.equal((await checkGateway(request("/%61pi/games/fixture/public-cover/" + version, { method: "HEAD" }), env)).status, 429);
  assert.equal(await checkGateway(request("/login", { method: "POST" }), env), null);
  assert.equal(await checkGateway(request("/forgot-password", { method: "POST" }), env), null);
  assert.equal((await checkGateway(request("/register", {method:"POST"}), {...env,SPORTMAP_OTP_LIMIT:search})).status,429);
  const recoveryLimited=await checkGateway(request("/forgot-password", {method:"POST"}), {...env,SPORTMAP_OTP_LIMIT:search});
  assert.equal(recoveryLimited.status,429);
  assert.equal(recoveryLimited.headers.get("Retry-After"),"60");
  assert.equal((await checkGateway(request("/login", { method: "POST" }), { ...env, SPORTMAP_OTP_LIMIT: undefined })).status, 503);
  const broken = { limit() { throw new Error("fixture sensitive data"); } };
  assert.equal((await checkGateway(request("/login", { method: "POST" }), { ...env, SPORTMAP_OTP_LIMIT: broken })).status, 503);
  assert.deepEqual(logs.mock.calls.map(call => JSON.parse(call.arguments[0]).code),
    ["pilot_config", "limiter_config", "limiter_unavailable"]);
});

test("provider registry honors selection, rejects unknown/prototype keys and loads only the selected adapter",async()=>{
  assert.equal(mapProviderId(undefined),"maplibre");
  assert.equal(mapProviderId(" maplibre "),"maplibre");
  assert.throws(()=>mapProviderId("mapbox"),/Unsupported MAP_PROVIDER/);
  assert.equal(mapProviderId("leaflet"),"leaflet");
  assert.doesNotThrow(()=>validateLeafletTileUrl("https://tiles.example.test/{z}/{x}/{y}.png"));
  for (const invalid of [undefined, "http://tiles.example.test/{z}/{x}/{y}.png",
    "https://tiles.example.test/{z}/{x}.png", "https://{s}.tiles.example.test/{z}/{x}/{y}.png",
    "https://user:secret@tiles.example.test/{z}/{x}/{y}.png"]) {
    assert.throws(()=>validateLeafletTileUrl(invalid),/requires an HTTPS/);
  }
  let first=0,second=0;
  const one={mount(){}}, two={mount(){}};
  const registry={one:async()=>{first++;return one;},two:async()=>{second++;return two;}};
  assert.equal(await resolveMapProvider("two",registry),two);
  assert.equal(first,0);assert.equal(second,1);
  await assert.rejects(resolveMapProvider("toString",registry),/not registered/);
});

test("local port probe distinguishes a live listener from a closed port without inspecting stale Windows records",async()=>{
  const server=createServer(socket=>socket.end());server.listen(0,"127.0.0.1");await once(server,"listening");
  const port=server.address().port;
  try {assert.equal(await localPortIsListening(port),true);} finally {await new Promise((resolve,reject)=>server.close(error=>error?reject(error):resolve()));}
  assert.equal(await localPortIsListening(port),false);
  await assert.rejects(localPortIsListening(-1),/Invalid/);
});

const stamp="2026-11-04T21:21:03Z";
const feature=(properties={},geometry={type:"Point",coordinates:[106.72,10.8]},id="n123")=>({type:"Feature",id,geometry,
  properties:{"@version":3,"@timestamp":1700000000,leisure:"sports_centre",sport:"badminton",name:"Sân thử",...properties}});
test("national OSM import only stages sourced sports facilities and strips contact/person metadata",()=>{
  const row=venueCandidate(feature({alt_name:"Tên cũ;Tên khác",branch:"Chi nhánh A",phone:"0901234567","addr:street":"Đường thử",user:"an-editor",uid:123}),stamp);
  assert.equal(row.source_key,"osm:node/123");assert.equal(row.source_url,"https://www.openstreetmap.org/node/123");
  assert.deepEqual(row.aliases,["Tên cũ","Tên khác"]);assert.equal(row.branch,"Chi nhánh A");
  assert.deepEqual(row.sport_ids,["badminton"]);
  const text=JSON.stringify(row);for(const privateValue of ["0901234567","an-editor",'"uid"','"user"'])assert.ok(!text.includes(privateValue));
  assert.equal(venueCandidate(feature({access:"private"}),stamp),null);
  assert.equal(venueCandidate(feature({access:"no"}),stamp),null);
  assert.equal(venueCandidate(feature({leisure:"",amenity:"cafe"}),stamp),null);
  assert.equal(venueCandidate(feature({sport:"unknown"}),stamp),null);
  assert.equal(venueCandidate(feature({}, {type:"Point",coordinates:[0,0]}),stamp),null);
  assert.equal(venueCandidate(feature({name:"Sân 0901234567"}),stamp).source_name,null);
  assert.equal(venueCandidate(feature({},undefined,"a246"),stamp).source_key,"osm:way/123");
  assert.equal(venueCandidate(feature({},undefined,"a247"),stamp).source_key,"osm:relation/123");
  assert.equal(preferredCandidate(row,{...row,source_version:2}).source_version,3);
});


test("compatibility ranks visible results stably and keeps anonymous cards unscored and in place", () => {
  const preferences = { level: "advanced", time: "weekend", style: "social" };
  const anonymous = { id: "anon", anonymous: true };
  const visible = (id, time, style, level) => ({ id, time, style, level });
  const low = visible("low", "weekday-evening", "practice", null);
  const flexible = visible("flexible", "flexible", "social", "advanced");
  const same = visible("same", "weekend", "social", "advanced");
  const results = [low, anonymous, flexible, same];
  assert.equal(compatibilityScore(anonymous, preferences), null);
  assert.equal(compatibilityReasons(anonymous, preferences), null);
  assert.equal(compatibilityScore(low, preferences), 0);
  assert.equal(compatibilityScore(flexible, preferences), 3);
  assert.deepEqual(compatibilityReasons(flexible, preferences), ["level", "time", "style"]);
  assert.equal(compatibilityScore(same, { ...preferences, level: undefined }), 2);
  assert.deepEqual(rankVisiblePlayers(results, preferences), [flexible, anonymous, same, low]);
  assert.deepEqual(results, [low, anonymous, flexible, same]);
});

test("Ready Radar schedules work only for a live expiry or a visible minute change", () => {
  const now = 600_000;
  assert.equal(nextRadarRefresh(now, null, null), null);
  assert.equal(nextRadarRefresh(now, now, now + 20_000), null);
  assert.equal(nextRadarRefresh(now, now + 1_200_000, null), 60_000);
  assert.equal(nextRadarRefresh(now, now + 1_200_000, now + 20_000), 20_000);
  assert.equal(nextRadarRefresh(now, now + 21_000, now + 30_000), 21_000);
});
