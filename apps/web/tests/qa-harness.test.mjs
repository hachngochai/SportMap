import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import {makeManifest} from "./qa/factory.mjs";
import {validateConfig} from "./qa/lib.mjs";
import {checkPilotFeatures, checkPilotJobGrants, pilotFlags} from "../scripts/check-pilot-features.mjs";
import {initializeDatabase, newDatabase} from "./fixtures/db.mjs";
import {selectMediaSmokeFixtures} from "./qa/media-smoke.mjs";
import {releaseSmokeConfig} from "./qa/v5-release-smoke.mjs";
test("QA fixture seed is deterministic and has 100 unique synthetic identities",()=>{
 const options={seed:20261107,t0:"2026-11-07T00:00:00.000Z",runId:"qa-reproducible"};
 const a=makeManifest("local","test-sha",options),b=makeManifest("local","test-sha",options);
 assert.deepEqual(a,b);assert.equal(a.actors.length,100);
 assert.equal(new Set(a.actors.map(a=>a.email)).size,100);
 assert.equal(a.actors.filter(a=>a.mode==="profile").length,24);
 assert.equal(a.actors.filter(a=>a.mode==="anonymous").length,16);
 assert.ok(a.actors.every(a=>a.email.endsWith("@sportmap.test")&&!Object.hasOwn(a,"lat")&&!Object.hasOwn(a,"lng")));
});
test("QA refuses hostile run IDs and a mismatched hosted destination",()=>{
 for(const runId of ["main","qa-../../real","qa-x';delete","qa-123"])assert.throws(()=>makeManifest("hosted","sha",{runId}));
 const config={owner:"sportmap-qa-v1",target:"hosted",origin:"https://sportmap-staging.dangthanhdat2372006.workers.dev",supabaseUrl:"https://mcrdupewchjcerfsjegz.supabase.co",projectRef:"mcrdupewchjcerfsjegz"};
 assert.equal(validateConfig(config),config);
 for(const patch of [{origin:"https://sportmap.example"},{origin:config.origin+"/wrong-path"},{supabaseUrl:"https://other.supabase.co"},{projectRef:"other"},{owner:"other"}])assert.throws(()=>validateConfig({...config,...patch}));
});
test("QA refuses the existing developer stack and accepts only its isolated ports",()=>{
 const config={owner:"sportmap-qa-v1",target:"local",origin:"http://127.0.0.1:3310",supabaseUrl:"http://127.0.0.1:55321",adminDatabaseUrl:"postgresql://postgres:example@127.0.0.1:55322/postgres",projectRef:"sportmap-qa"};
 assert.equal(validateConfig(config),config);
 for(const patch of [{origin:"http://127.0.0.1:3100"},{supabaseUrl:"http://127.0.0.1:54321"},{adminDatabaseUrl:"postgresql://postgres:example@127.0.0.1:54322/postgres"},{projectRef:"sportmap"},{adminDatabaseUrl:"postgresql://postgres:example@other.example:55322/postgres"}])assert.throws(()=>validateConfig({...config,...patch}));
});

test("V5 release smoke refuses shared staging, local services in hosted mode and reused actors", () => {
  const hosted = {
    target: "hosted", origin: "https://sportmap-v5-qa.example.test", supabaseUrl: "https://isolated.supabase.co",
    buildId: "v5_test_build", publishableKey: "test-only",
    accounts: Object.fromEntries(["host", "player", "moderator"].map(role => [role, { email: role + "@example.test", password: "fixture" }])),
    meeting: { city: "ho-chi-minh-city", lng: 106.693, lat: 10.776 },
  };
  assert.equal(releaseSmokeConfig(hosted, "hosted").origin, hosted.origin);
  for (const patch of [
    { origin: "https://sportmap-staging.dangthanhdat2372006.workers.dev" },
    { supabaseUrl: "https://mcrdupewchjcerfsjegz.supabase.co" },
    { origin: "https://127.0.0.1:3310" },
    { origin: hosted.origin + "/unexpected" },
    { accounts: { ...hosted.accounts, player: hosted.accounts.host } },
  ]) assert.throws(() => releaseSmokeConfig({ ...hosted, ...patch }, "hosted"));
  assert.throws(() => releaseSmokeConfig({ ...hosted, target: "local" }, "local"), /loopback/);
  const local = { ...hosted, target: "local", origin: "http://127.0.0.1:3310", supabaseUrl: "http://127.0.0.1:55421" };
  assert.equal(releaseSmokeConfig(local, "local").supabaseUrl, local.supabaseUrl);
});

test("pilot configuration rejects invalid flags, hidden Finder controls and cleanup secrets", () => {
  assert.deepEqual([...pilotFlags({ SPORTMAP_AVATAR_ENABLED: "false" })], []);
  assert.throws(() => pilotFlags({ DISCOVERY_WAITLIST_ENABLED: "1" }), /must be true or false/);
  assert.throws(() => pilotFlags({ SPORTMAP_FINDER_AVATAR_ENABLED: "true" }), /requires avatar management/);
  assert.throws(() => pilotFlags({ SPORTMAP_AVATAR_CLEANUP_TOKEN: "fixture" }), /out of the web environment/);
  assert.throws(()=>pilotFlags({SPORTMAP_AA_ENABLED:"1"}),/must be true or false/);
});

test("AA release preflight rejects inactive/incomplete rollout and verifies each authenticated RPC grant",async t=>{
 const db=newDatabase();t.after(()=>db.close());await initializeDatabase(db);
 const sql={unsafe:async(query,args)=>(await db.query(query,args)).rows},flags=pilotFlags({SPORTMAP_AA_ENABLED:"true"});
 await db.exec('set role sportmap_discovery_reader');
 await assert.rejects(checkPilotFeatures(sql,'https://example.test','fixture',flags),/capability/);
 await db.exec('reset role;update sportmap.aa_capability set ready=true,profile_policy=true;set role sportmap_discovery_reader');
 await checkPilotFeatures(sql,'https://example.test','fixture',flags);
 await db.exec('reset role;revoke execute on function public.sportmap_set_profile_visibility(text) from authenticated;set role sportmap_discovery_reader');
 await assert.rejects(checkPilotFeatures(sql,'https://example.test','fixture',flags),/RPC or grants/);
});

test("V5 preflight requires court seat allocation, current RPC grants and a private ledger", async t => {
  const db = newDatabase();
  t.after(() => db.close());
  await initializeDatabase(db, { through: "20261119005400_v5_account_avatar_presence.sql" });
  const sql = { unsafe: async (query, args) => (await db.query(query, args)).rows };
  const flags = pilotFlags({ SPORTMAP_AA_ENABLED: "true", SPORTMAP_SESSION_LOCATIONS_ENABLED: "true", SPORTMAP_GROUPS_ENABLED: "true" });
  const run = () => checkPilotFeatures(sql, "https://example.test", "fixture", flags);
  await db.exec(`update sportmap.aa_capability set ready=true,profile_policy=true;
    update sportmap.countries set session_locations_enabled=true where code='VN';
    set role sportmap_discovery_reader`);
  await assert.rejects(run(), /Court pair allocation/);
  await db.exec("reset role");
  await db.exec(await readFile(new URL("../../../supabase/migrations/20261119005500_v5_court_pair_allocations.sql", import.meta.url), "utf8"));
  await db.exec("set role sportmap_discovery_reader");
  await assert.rejects(run(), /Pair registration permission/);
  await db.exec("reset role");
  for (const name of ["20261119005600_v5_game_view_slot_status.sql", "20261119005700_v5_game_slot_view_rollout.sql",
    "20261119005800_v5_pair_registration_permissions.sql", "20261119005900_v5_pair_reconfirmation_permissions.sql"]) {
    await db.exec(await readFile(new URL("../../../supabase/migrations/" + name, import.meta.url), "utf8"));
  }
  await db.exec("set role sportmap_discovery_reader");
  await assert.rejects(run(), /sportmap_private_occurrence_attendees/);
  await db.exec("reset role");
  await db.exec(await readFile(new URL("../../../supabase/migrations/20261119006000_v5_private_occurrence_attendees.sql", import.meta.url), "utf8"));
  await db.exec("set role sportmap_discovery_reader");
  await run();
  await db.exec("reset role; grant execute on function public.sportmap_private_occurrence_attendees(text,uuid,uuid) to anon; set role sportmap_discovery_reader");
  await assert.rejects(run(), /sportmap_private_occurrence_attendees/);
  await db.exec("reset role; revoke execute on function public.sportmap_private_occurrence_attendees(text,uuid,uuid) from anon");
  await db.exec("grant select (id) on sportmap.session_expenses to sportmap_discovery_reader; set role sportmap_discovery_reader");
  await assert.rejects(run(), /private table access: session_expenses/);
  await db.exec(`reset role; revoke select (id) on sportmap.session_expenses from sportmap_discovery_reader;
    revoke execute on function public.sportmap_session_template(text,text,bigint) from authenticated;
    set role sportmap_discovery_reader`);
  await assert.rejects(run(), /sportmap_session_template/);
  await db.exec("reset role; set role sportmap_jobs");
  await checkPilotJobGrants(sql, true);
  await db.exec("reset role; grant execute on function public.sportmap_lease_session_email(integer) to authenticated; set role sportmap_jobs");
  await checkPilotJobGrants(sql, false);
  await assert.rejects(checkPilotJobGrants(sql, true), /sportmap_lease_session_email/);
});

test("staging media smoke only accepts distinct accounts and a game owned by the active synthetic run", () => {
  const manifest = makeManifest("hosted", "test-sha", { runId: "qa-mediasmoke" });
  for (let i = 0; i < 3; i++) manifest.actors[i].uuid = `00000000-0000-4000-8000-00000000000${i + 1}`;
  const settings = { host: "U001", member: "U002", outsider: "U003", gameId: "game-fixture", gallerySlot: 2 };
  manifest.games.push({ id: settings.gameId, host: manifest.actors[0].uuid });
  assert.deepEqual(selectMediaSmokeFixtures(manifest, settings), { indexes: [0, 1, 2], gameId: "game-fixture", gallerySlot: 2 });
  for (const patch of [{ host: "U002", member: "U001" }, { outsider: "U002" }, { outsider: "U004" },
    { gameId: "other-game" }, { gameId: "../account" }, { gallerySlot: 4 }]) {
    assert.throws(() => selectMediaSmokeFixtures(manifest, { ...settings, ...patch }), { code: "QA_BLOCKED" });
  }
  manifest.deletedActors.push("U002");
  assert.throws(() => selectMediaSmokeFixtures(manifest, settings), { code: "QA_BLOCKED" });
});

test("pilot preflight verifies read-only grants and rejects disabled or cacheable media", async (t) => {
  const db = newDatabase();
  t.after(() => db.close());
  await initializeDatabase(db);
  await db.exec("set role sportmap_discovery_reader");
  const sql = { unsafe: async (query, args) => (await db.query(query, args)).rows };
  const origin = new URL("http://127.0.0.1:57321");
  const key = "sb_publishable_fixture";
  const enabled = pilotFlags({
    DISCOVERY_WAITLIST_ENABLED: "true", SPORTMAP_AVATAR_ENABLED: "true", SPORTMAP_GALLERY_ENABLED: "true",
    SPORTMAP_GAME_COVER_ENABLED: "true", SPORTMAP_FINDER_AVATAR_ENABLED: "true",
  });
  const visited = [];
  const request = async (url, options) => {
    assert.equal(url.origin, origin.origin);
    assert.equal(options.headers.apikey, key);
    assert.equal(options.headers.Authorization, undefined);
    assert.equal(options.headers["X-Avatar-Cleanup"], undefined);
    assert.equal(options.method ?? "GET", "GET");
    visited.push(url.pathname);
    return new Response(null, { status: 401, headers: { "Cache-Control": "private, no-store" } });
  };
  await checkPilotFeatures(sql, origin, key, pilotFlags({}), () => assert.fail("Flags are off"));
  await checkPilotFeatures(sql, origin, key, enabled, request);
  assert.deepEqual(visited.sort(), ["avatar", "finder-avatar", "game-cover", "profile-gallery"]
    .map((name) => "/functions/v1/sportmap-" + name).sort());
  await assert.rejects(checkPilotFeatures(sql, origin, key, enabled, async (url, options) =>
    url.pathname.endsWith("game-cover") ? new Response(null, { status: 404 }) : request(url, options)),
  /sportmap-game-cover did not return/);
  await assert.rejects(checkPilotFeatures(sql, origin, key, enabled, async () =>
    new Response(null, { status: 401, headers: { "Cache-Control": "private, x-no-store" } })),
  /did not return/);

  await db.exec("reset role; revoke select on sportmap.discovery_waitlist_games from sportmap_discovery_reader; set role sportmap_discovery_reader");
  await assert.rejects(checkPilotFeatures(sql, origin, key, enabled, request), /waitlist view/);
  await db.exec("reset role; grant execute on function public.sportmap_cover_reported(uuid,bigint) to authenticated; set role sportmap_discovery_reader");
  await assert.rejects(checkPilotFeatures(sql, origin, key, pilotFlags({ SPORTMAP_GAME_COVER_ENABLED: "true" }), request),
    /sportmap_cover_reported/);
  await db.exec("reset role; drop function public.sportmap_avatar_cleanup(uuid[]); set role sportmap_discovery_reader");
  await assert.rejects(checkPilotFeatures(sql, origin, key, pilotFlags({ SPORTMAP_AVATAR_ENABLED: "true" }), request),
    /sportmap_avatar_cleanup/);
});
