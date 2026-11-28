import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { test } from "node:test";
import { crc32, deflateSync } from "node:zlib";
import { initializeDatabase, newDatabase } from "./fixtures/db.mjs";
import { playCell } from "../src/modules/players/play-area.ts";
import { createProfileMediaHandler } from "../../../supabase/functions/_shared/profile-media.ts";
import { avatarByteLimit, normalizeAvatar, normalizeCover, readBytes } from "../../../supabase/functions/_shared/profile-png.ts";

function chunk(type, data = Buffer.alloc(0)) {
  const chunk = Buffer.alloc(data.length + 12);
  chunk.writeUInt32BE(data.length);
  chunk.write(type, 4);
  data.copy(chunk, 8);
  chunk.writeUInt32BE(crc32(chunk.subarray(4, -4)), chunk.length - 4);
  return chunk;
}

function fixture({ width = 256, height = 256, metadata = "tEXt", raster = Buffer.alloc(height * (1 + width * 4)) } = {}) {
  const header = Buffer.alloc(13);
  header.writeUInt32BE(width);
  header.writeUInt32BE(height, 4);
  header[8] = 8;
  header[9] = 6;
  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk("IHDR", header),
    chunk(metadata, Buffer.from("GPS\0private fixture")), chunk("IDAT", deflateSync(raster)), chunk("IEND"),
  ]);
}

test("avatar normalization validates PNG raster and removes all metadata", async () => {
  const image = await normalizeAvatar(fixture());
  assert.ok(!Buffer.from(image).includes("GPS"));
  assert.deepEqual(await normalizeAvatar(image), image);
  const corrupted = fixture();
  corrupted[40] ^= 1;
  const badFilter = Buffer.alloc(256 * 1025);
  badFilter[0] = 5;
  for (const bytes of [
    Buffer.from("<svg/>"), corrupted, fixture({ width: 65_000, raster: Buffer.alloc(256 * 1025) }), fixture({ metadata: "acTL" }),
    fixture({ raster: Buffer.alloc(256 * 1025 + 1) }), fixture({ raster: badFilter }),
    Buffer.concat([fixture(), Buffer.of(0)]), fixture().subarray(0, -1),
  ]) await assert.rejects(normalizeAvatar(bytes));
  const largeBody = new Blob([new Uint8Array(avatarByteLimit + 1)]).stream();
  await assert.rejects(readBytes(largeBody, avatarByteLimit), RangeError);
});

test("game cover normalization enforces its landscape raster and strips metadata", async () => {
  const wide = fixture({ width: 512, height: 288 });
  const cover = await normalizeCover(wide);
  assert.ok(!Buffer.from(cover).includes("GPS"));
  await assert.rejects(normalizeAvatar(wide));
  await assert.rejects(normalizeCover(fixture()));
  await assert.rejects(normalizeCover(fixture({ width: 512, height: 288, metadata: "acTL" })));
  await assert.rejects(normalizeCover(fixture({ width: 512, height: 288, raster: Buffer.alloc(288 * 2049 + 1) })));
});

test("avatar ownership, retries, replacement and account deletion leave a cleanup record", async (t) => {
  const db = newDatabase();
  t.after(() => db.close());
  await initializeDatabase(db);
  const actor = randomUUID(), other = randomUUID(), request = randomUUID(), nextRequest = randomUUID();
  await db.query("insert into auth.users(id) values ($1), ($2)", [actor, other]);
  await db.exec(`
    grant usage on schema storage to authenticated;
    grant select on storage.objects to authenticated;
    create policy fixture_permissive on storage.objects for select to authenticated using (true);
    insert into storage.objects values ('sportmap-avatars'), ('fixture-other');
    set role authenticated;
  `);
  assert.deepEqual((await db.query("select bucket_id from storage.objects")).rows, [{ bucket_id: "fixture-other" }]);
  await assert.rejects(db.query("select public.sportmap_avatar_current($1)", [actor]), /permission denied/);
  assert.equal((await db.query("select public.sportmap_my_player_details_v5() as details")).rows[0].details, null);
  const avatarPresence = async (owner) => {
    await db.exec("reset role; set role authenticated");
    try {
      await db.query("select set_config('request.jwt.claim.sub',$1,false)", [owner]);
      return (await db.query("select public.sportmap_my_player_details_v5() as details")).rows[0].details;
    } finally {
      await db.exec("reset role; set role service_role");
    }
  };
  await db.exec("reset role; set role service_role;");
  const run = async (action, args = [], signature = args.map((_, i) => "$" + (i + 1)).join(",")) =>
    (await db.query(`select public.sportmap_avatar_${action}(${signature}) as result`, args)).rows[0].result;
  const digest = "0".repeat(64);
  const begin = (owner, id, hash = digest) => run("begin", [owner, id, hash]);
  const initial = await begin(actor, request);
  assert.equal(initial.state, "pending");
  assert.deepEqual(await begin(actor, request), initial);
  assert.equal((await begin(actor, request, "1".repeat(64))).state, "conflict");
  assert.equal((await begin(actor, nextRequest)).state, "busy");
  assert.equal(await run("activate", [other, initial.id]), false);
  assert.equal(await run("current", [actor]), null);
  assert.equal((await avatarPresence(actor)).has_avatar, false);
  assert.equal(await run("activate", [actor, initial.id]), true);
  assert.equal(await run("activate", [actor, initial.id]), true);
  assert.deepEqual(await avatarPresence(actor), { display_name: "", bio: "", levels: {}, preferences: {}, has_avatar: true });
  assert.equal((await avatarPresence(other)).has_avatar, false);
  const replacement = await begin(actor, nextRequest);
  assert.equal(await run("current", [actor]), initial.id);
  assert.equal(await run("activate", [actor, replacement.id]), true);
  assert.equal(await run("current", [actor]), replacement.id);
  assert.equal(await run("current", [other]), null);
  assert.equal((await begin(actor, request)).state, "conflict");
  assert.deepEqual(await run("cleanup", [[replacement.id]], "$1::uuid[]"), []);
  assert.equal(await run("current", [actor]), replacement.id);
  const cancelled = await begin(actor, randomUUID());
  await run("remove", [actor]);
  assert.equal(await run("current", [actor]), null);
  assert.equal((await avatarPresence(actor)).has_avatar, false);
  assert.equal(await run("activate", [actor, cancelled.id]), false);
  const last = await begin(actor, randomUUID());
  assert.equal(await run("activate", [actor, last.id]), true);
  await db.exec("reset role");
  await db.query("delete from auth.users where id=$1", [actor]);
  await db.exec(`update sportmap.avatar_uploads set created_at=now()-interval '21 minutes',
    retired_at=case when state='retired' then now()-interval '11 minutes' end; set role service_role;`);
  assert.equal(await run("current", [actor]), null);
  assert.equal((await begin(actor, randomUUID())).state, "forbidden");
  const due = await run("cleanup");
  assert.deepEqual(due.sort(), [initial.id, replacement.id, cancelled.id, last.id].sort());
  await run("cleanup", [due], "$1::uuid[]");
  assert.deepEqual(await run("cleanup"), []);
});

test("gallery slots keep avatar compatibility, request isolation and a shared quota", async (t) => {
  const db = newDatabase();
  t.after(() => db.close());
  await initializeDatabase(db);
  const owner = randomUUID();
  await db.query("insert into auth.users(id) values ($1)", [owner]);
  await db.exec("set role authenticated;");
  await assert.rejects(db.query("select public.sportmap_avatar_current($1, 1)", [owner]), /permission denied/);
  await assert.rejects(db.query("select public.sportmap_avatar_remove($1, 1)", [owner]), /permission denied/);
  await assert.rejects(db.query("select public.sportmap_avatar_begin($1, $2, $3, 1)", [owner, randomUUID(), "0".repeat(64)]), /permission denied/);
  await db.exec("reset role; set role service_role;");
  const call = async (action, args) => (await db.query(
    `select public.sportmap_avatar_${action}(${args.map((_, i) => "$" + (i + 1)).join(",")}) as result`, args,
  )).rows[0].result;
  const begin = (slot, request = randomUUID()) => call("begin", [owner, request, "0".repeat(64), slot]);
  const current = (slot) => call("current", slot === 0 ? [owner] : [owner, slot]);
  const activate = (id) => call("activate", [owner, id]);

  const avatar = await call("begin", [owner, randomUUID(), "0".repeat(64)]);
  assert.equal(await activate(avatar.id), true);
  for (const invalid of [null, -1, 4]) assert.equal((await begin(invalid)).state, "conflict");
  const request = randomUUID();
  const first = await begin(1, request);
  assert.deepEqual(await begin(1, request), first);
  assert.equal((await begin(2, request)).state, "conflict");
  assert.equal((await begin(2)).state, "busy");
  assert.equal(await activate(first.id), true);
  const second = await begin(2);
  assert.equal(await activate(second.id), true);
  const third = await begin(3);
  assert.equal(await activate(third.id), true);
  const replacement = await begin(1);
  assert.equal(await current(1), first.id);
  assert.equal(await activate(replacement.id), true);
  assert.equal(await current(1), replacement.id);
  assert.equal(await current(2), second.id);
  assert.equal(await current(3), third.id);
  assert.equal(await current(0), avatar.id);

  await call("remove", [owner, 1]);
  assert.equal(await current(1), null);
  assert.equal(await current(0), avatar.id);
  assert.equal(await current(2), second.id);
  const pending = await begin(2);
  await call("remove", [owner]);
  assert.equal(await current(0), null);
  assert.equal(await current(2), second.id);
  assert.equal(await activate(pending.id), true);
  assert.equal((await begin(3)).state, "limited");
});

test("game cover rights follow consent, current participation, blocks and game lifecycle", async (t) => {
  const db = newDatabase();
  t.after(() => db.close());
  await initializeDatabase(db);
  const host = randomUUID(), member = randomUUID(), outsider = randomUUID();
  const game = "fixture-cover", otherGame = "fixture-cover-other", venue = "sample-thao-dien";
  await db.query("insert into auth.users(id) values ($1), ($2), ($3)", [host, member, outsider]);
  await db.query(`
    insert into sportmap.games(id,sport_id,venue_id,title_vi,title_en,starts_at,open_slots,level,fee_minor,status,host_user_id)
    select id,'badminton',$3,'Kèo thử','Test game',now()+interval '2 hours',4,'all',0,'open',$4
    from unnest(array[$1,$2]::text[]) id
  `, [game, otherGame, venue, host]);
  await db.query("insert into sportmap.player_profiles(user_id,city_id) values ($1,'ho-chi-minh-city'),($2,'ho-chi-minh-city')", [host, member]);
  await db.query("insert into sportmap.participations(game_id,player_id,status) values ($1,$2,'pending')", [game, member]);

  const call = async (action, ...args) => (await db.query(
    `select public.sportmap_cover_${action}(${args.map((_, i) => "$" + (i + 1)).join(",")}) as result`, args,
  )).rows[0].result;
  const begin = (actor, target, request = randomUUID(), consent = true) => call("begin", actor, request, "0".repeat(64), target, consent);
  const current = (actor) => call("current", actor, game);
  await db.exec("set role anon");
  await assert.rejects(db.query("select public.sportmap_has_game_cover($1)", [game]), /permission denied/);
  await db.exec("reset role; set role authenticated;");
  await assert.rejects(current(host), /permission denied/);
  await assert.rejects(begin(host, game), /permission denied/);
  await db.exec("reset role; set role service_role;");
  assert.equal((await begin(host, game, randomUUID(), false)).state, "unavailable");
  assert.equal((await begin(member, game)).state, "unavailable");
  const request = randomUUID();
  const first = await begin(host, game, request);
  assert.equal(first.state, "pending");
  assert.deepEqual(await begin(host, game, request), first);
  assert.equal((await begin(host, otherGame, request)).state, "conflict");
  assert.equal(await call("activate", host, otherGame, first.id), false);
  const { rows: [{ active }] } = await db.query("select public.sportmap_avatar_activate($1,$2) as active", [host, first.id]);
  assert.equal(active, false);
  assert.equal(await call("activate", host, game, first.id), true);
  assert.equal(await current(host), first.id);
  assert.equal(await current(member), null);
  assert.equal(await current(outsider), null);
  await call("remove", member, game);
  assert.equal(await current(host), first.id);

  await db.exec("reset role;");
  await db.query("update sportmap.participations set status='confirmed' where game_id=$1", [game]);
  assert.equal(await current(member), first.id);
  await db.query("select set_config('request.jwt.claim.sub',$1,false)", [member]);
  await db.exec("set role authenticated;");
  assert.equal((await db.query("select public.sportmap_has_game_cover($1) as visible", [game])).rows[0].visible, true);
  await db.exec("reset role;");
  await db.query("insert into sportmap.player_invites(sender_id,recipient_id,sport_id,status) values ($1,$2,'badminton','blocked')", [member, host]);
  assert.equal(await current(member), null);
  await db.exec("delete from sportmap.player_invites;");
  await db.query("update sportmap.participations set status='needs_reconfirmation', offer_expires_at=now()+interval '1 hour' where game_id=$1", [game]);
  assert.equal(await current(member), null);
  await db.query("update sportmap.venues set is_public=false where id=$1", [venue]);
  assert.equal(await current(host), null);
  assert.equal((await begin(host, game)).state, "unavailable");
  await db.query("update sportmap.venues set is_public=true where id=$1", [venue]);

  const replacement = await begin(host, game);
  assert.equal(await current(host), first.id);
  assert.equal(await call("activate", host, game, replacement.id), true);
  assert.equal(await current(host), replacement.id);
  const pending = await begin(host, game);
  await db.query("update sportmap.games set status='cancelled' where id=$1", [game]);
  assert.equal(await current(host), null);
  assert.equal(await call("activate", host, game, pending.id), false);
  const final = await begin(host, otherGame);
  assert.equal(await call("activate", host, otherGame, final.id), true);
  await db.query("delete from sportmap.games where id=$1", [otherGame]);
  await db.exec("update sportmap.avatar_uploads set created_at=now()-interval '21 minutes', retired_at=now()-interval '11 minutes' where state='retired';");
  const { rows: [{ due }] } = await db.query("select public.sportmap_avatar_cleanup() as due");
  assert.deepEqual(due.sort(), [first.id, replacement.id, pending.id, final.id].sort());
});

test("cover reports disclose evidence only to assigned moderators and retire only the reported version", async (t) => {
  const db = newDatabase();
  t.after(() => db.close());
  await initializeDatabase(db);
  const host = randomUUID(), player = randomUUID(), moderator = randomUUID(), game = "fixture-cover-report";
  await db.query("insert into auth.users(id) values ($1),($2),($3)", [host, player, moderator]);
  await db.query(`
    insert into sportmap.games(id,sport_id,venue_id,title_vi,title_en,starts_at,open_slots,level,fee_minor,status,host_user_id)
    values ($1,'badminton','sample-thao-dien','Kèo thử','Test game',now()+interval '2 hours',4,'all',0,'open',$2)
  `, [game, host]);
  await db.query("insert into sportmap.participations(game_id,player_id,status) values ($1,$2,'confirmed')", [game, player]);
  const result = async (sql, args) => (await db.query(sql, args)).rows[0].result;
  async function upload() {
    const pending = await result("select public.sportmap_cover_begin($1,$2,$3,$4,true) as result", [host, randomUUID(), "0".repeat(64), game]);
    assert.equal(await result("select public.sportmap_cover_activate($1,$2,$3) as result", [host, game, pending.id]), true);
    return pending.id;
  }
  async function as(actor) {
    await db.exec("reset role;");
    await db.query("select set_config('request.jwt.claim.sub',$1,false)", [actor]);
    await db.exec("set role authenticated;");
  }
  const access = () => result("select public.sportmap_game_cover_access($1) as result", [game]);
  const submit = (key) => result("select public.sportmap_report_game_cover($1,'image_rights') as result", [key]);
  const evidence = (actor, id) => result("select public.sportmap_cover_reported($1,$2) as result", [actor, id]);
  const remove = (id) => result("select public.sportmap_remove_reported_game_cover($1) as result", [id]);

  const first = await upload();
  await as(host);
  assert.deepEqual(await access(), { visible: true, report_key: null });
  await as(player);
  const { report_key: key } = await access();
  assert.ok(key && key !== first);
  assert.equal(await submit(key), "saved");
  assert.equal(await submit(key), "saved");
  await db.exec("reset role;");
  const { rows: [report] } = await db.query("select id::text, evidence, country_code from sportmap.safety_reports");
  assert.equal(report.evidence, "");
  assert.equal(report.country_code, "VN");
  assert.equal(await evidence(player, report.id), null);
  assert.equal(await evidence(moderator, report.id), null);
  await db.query("insert into sportmap.moderators(user_id,country_code) values ($1,'VN')", [moderator]);
  assert.equal(await evidence(moderator, report.id), first);

  await as(player);
  await assert.rejects(evidence(moderator, report.id), /permission denied/);
  assert.equal(await remove(report.id), "forbidden");
  await db.exec("reset role;");
  const replacement = await upload();
  assert.equal(await result("select public.sportmap_cover_version($1,$2,$3) as result", [player, game, key]), null);
  assert.equal(await evidence(moderator, report.id), null);
  await as(player);
  assert.equal(await submit(key), "unavailable");
  const { report_key: replacementKey } = await access();
  assert.equal(await submit(replacementKey), "saved");

  await as(moderator);
  assert.equal(await remove(report.id), "saved");
  await db.exec("reset role;");
  assert.equal(await result("select public.sportmap_cover_current($1,$2) as result", [player, game]), replacement);
  const { rows: [{ id }] } = await db.query("select id::text from sportmap.safety_reports where target_id=$1", [replacementKey]);
  assert.equal(await evidence(moderator, id), replacement);
  await as(moderator);
  assert.equal(await remove(id), "saved");
  await db.exec("reset role;");
  assert.equal(await result("select public.sportmap_cover_current($1,$2) as result", [player, game]), null);
  assert.equal(await evidence(moderator, id), null);
});

test("Finder avatar consent belongs to one image and still requires a current named group grant", async (t) => {
  const db = newDatabase();
  t.after(() => db.close());
  await initializeDatabase(db);
  const people = Array.from({ length: 8 }, () => randomUUID());
  const [owner, viewer, peerA, , other] = people;
  const cell = playCell({ lng: 106.711, lat: 10.791 });
  const sport = "badminton";
  await db.query("insert into auth.users(id) select id from unnest($1::uuid[]) id", [people]);
  await db.query(`
    insert into sportmap.player_profiles(user_id,city_id,visible,disclose_profile,play_cell)
    select id,'ho-chi-minh-city',true,ordinal <= 5,$2 from unnest($1::uuid[]) with ordinality ids(id,ordinal)
    where id <> $3
  `, [people, cell, other]);
  await db.query("insert into sportmap.player_sports(user_id,sport_id) select user_id,$1 from sportmap.player_profiles", [sport]);
  const result = async (sql, args) => (await db.query(sql, args)).rows[0].result;
  const profile = await result("select id as result from sportmap.player_profiles where user_id=$1", [owner]);
  const share = (request, enable) => result("select public.sportmap_set_avatar_sharing($1,$2) as result", [request, enable]);
  const current = (actor, filterSport = sport) => result("select public.sportmap_avatar_finder_current($1,$2,$3) as result", [actor, profile, filterSport]);
  const search = () => result("select public.sportmap_find_players_with_avatars('VN',$1,$2,1) as result", [sport, cell]);
  async function as(actor) {
    await db.exec("reset role;");
    await db.query("select set_config('request.jwt.claim.sub',$1,false)", [actor]);
    await db.exec("set role authenticated;");
  }
  async function upload(request) {
    const image = await result("select public.sportmap_avatar_begin($1,$2,$3) as result", [owner, request, "0".repeat(64)]);
    assert.equal(await result("select public.sportmap_avatar_activate($1,$2) as result", [owner, image.id]), true);
    return image.id;
  }
  const request = randomUUID(), image = await upload(request);
  await as(viewer);
  // Newly uploaded slot-0 avatars sync publicly by default for public profiles while keeping anonymous cards private.
  const cards = (await search()).players;
  assert.equal(cards.find((card) => card.id === profile).has_avatar, true);
  assert.equal(cards.filter((card) => card.anonymous).length, 3);
  for (const card of cards.filter((card) => card.anonymous)) assert.deepEqual(Object.keys(card).sort(), ["anonymous", "id"]);
  await assert.rejects(current(viewer), /permission denied/);
  assert.equal(await share(request, true), "stale");
  await db.exec("reset role;");
  assert.equal(await current(viewer), image);
  assert.equal(await current(viewer, "football"), null);
  assert.equal(await current(other), null);
  await db.query("insert into sportmap.player_invites(sender_id,recipient_id,sport_id,status) values ($1,$2,$3,'blocked')", [owner, viewer, sport]);
  assert.equal(await current(viewer), null);
  await db.exec("delete from sportmap.player_invites;");
  await db.query("update sportmap.player_profiles set visible=false where user_id=$1", [peerA]);
  assert.equal(await current(viewer), null);
  await db.query("update sportmap.player_profiles set visible=true where user_id=$1", [peerA]);
  assert.equal(await current(viewer), image);
  await db.query("update sportmap.player_discovery_grants set expires_at=clock_timestamp()-interval '1 second' where viewer_id=$1", [viewer]);
  assert.equal(await current(viewer), null);
  await as(viewer);
  await search();
  await db.exec("reset role;");
  await db.query("update sportmap.player_profiles set disclose_profile=false where user_id=$1", [owner]);
  assert.equal(await current(viewer), null);
  await as(owner);
  assert.equal(await share(request, true), "unavailable");
  await db.exec("reset role;");
  await db.query("update sportmap.player_profiles set disclose_profile=true where user_id=$1", [owner]);
  await as(owner);
  const sharing = () => result("select public.sportmap_my_avatar_sharing() as result");
  // Re-enabling a public profile keeps avatar sharing in sync; owner can still explicitly opt out.
  assert.equal((await sharing()).shared, true);
  assert.equal(await share(request, false), "saved");
  assert.equal((await sharing()).shared, false);
  await as(viewer);
  assert.equal((await search()).players.find((card) => card.id === profile).has_avatar, undefined);
  await as(owner);
  assert.equal(await share(request, true), "saved");
  await db.exec("reset role;");
  const nextImage = await upload(randomUUID());
  await as(owner);
  assert.equal((await sharing()).shared, true);
  assert.equal(await share(request, true), "stale");
  await db.exec("reset role;");
  assert.equal(await current(viewer), nextImage);
});

test("the media processor distinguishes forbidden, oversize and invalid PNG uploads", async t => {
  const actor = randomUUID();
  const handler = createProfileMediaHandler({url:"https://media.example.test",publishable:"test",secret:"test"}, "avatar");
  t.mock.method(globalThis,"fetch",async url => {
    if (url.pathname === "/auth/v1/user") return Response.json({id:actor});
    if (url.pathname.endsWith("sportmap_account_access")) return Response.json(true);
    if (url.pathname.endsWith("sportmap_avatar_begin")) return Response.json({state:"forbidden"});
    throw new Error("Unexpected media request");
  });
  const upload = body => handler(new Request("https://media.example.test/avatar",{
    method:"PUT", body, headers:{"content-type":"image/png","x-avatar-request":randomUUID(),authorization:"Bearer fixture"},
  }));
  assert.equal((await upload(fixture())).status,403);
  assert.equal((await upload(new Uint8Array(avatarByteLimit+1))).status,413);
  assert.equal((await upload(fixture({raster:Buffer.alloc(256*1025+1)}))).status,422);
});
