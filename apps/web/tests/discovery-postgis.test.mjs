import { randomUUID } from "node:crypto";
import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import { initializeDatabase, newDatabase } from "./fixtures/db.mjs";
import { PgDialect } from "drizzle-orm/pg-core";
import {
  discoverGamesQuery, discoverVenuesQuery, discoveryAnchorsQuery, discoveryCountryQuery, discoveryCatalogQuery, discoveryResultLimit, discoverySportsQuery, discoveryPlacesQuery,
} from "../src/modules/map/discovery-query.ts";

import { signInDestination } from "../src/modules/auth/destination.ts";
import { discoveryScope, readDiscoveryCursor, writeDiscoveryCursor } from "../src/modules/map/discovery-cursor.ts";

const db = newDatabase();
const dialect = new PgDialect();
const countryCode = "VN";
const vietnam = { west: 101.8, south: 7.8, east: 116, north: 23.5 };
const center = { lng: 106.735, lat: 10.805 };
const bounds = { west: 106.64, south: 10.69, east: 106.80, north: 10.87 };

async function execute(query) {
  const { sql, params } = dialect.sqlToQuery(query);
  return (await db.query(sql, params)).rows;
}

before(async () => {
  await initializeDatabase(db);

  await db.exec(`
    insert into sportmap.venues
    select 'private-venue', city_id, 'Private test venue', area, point, false
    from sportmap.venues where id = 'sample-thao-dien';
    insert into sportmap.games
    select id, 'badminton', venue, id, id, starts, slots, 'all', 0, status
    from (values
      ('draft-game', 'sample-thao-dien', now() + interval '1 hour', 3, 'draft'),
      ('full-game', 'sample-thao-dien', now() + interval '1 hour', 0, 'open'),
      ('past-game', 'sample-thao-dien', now() - interval '1 minute', 3, 'open'),
      ('private-game', 'private-venue', now() + interval '1 hour', 3, 'open')
    ) example(id, venue, starts, slots, status);
    set role sportmap_discovery_reader;
  `);
});

after(() => db.close());

test("public result cursors bind to the collection and all search inputs, and expire", () => {
  const now = new Date("2026-11-09T08:00:00.000Z");
  const query = { area: { mode: "radius", center, radiusKm: 1 }, sportId: "badminton", hours: 24 };
  const scope = discoveryScope("games", countryCode, query);
  const value = { kind: "games", scope, anchor: now.toISOString(), id: "qa-last", startsAt: "2026-11-09T10:00:00.000001Z", distanceKm: 0.33 };
  const cursor = writeDiscoveryCursor(value);
  assert.deepEqual(readDiscoveryCursor(cursor, "games", scope, "radius", now), value);
  assert.throws(() => readDiscoveryCursor(cursor, "venues", scope, "radius", now));
  assert.throws(() => readDiscoveryCursor(cursor, "games", discoveryScope("games", "VN", { ...query, hours: 48 }), "radius", now));
  assert.throws(() => readDiscoveryCursor(cursor, "games", discoveryScope("games", "VN", { ...query, venueId: "sample-thao-dien" }), "radius", now));
  assert.throws(() => readDiscoveryCursor(cursor, "games", scope, "bounds", now));
  assert.throws(() => readDiscoveryCursor(cursor, "games", scope, "radius", new Date(now.getTime() + 600001)));
  assert.throws(() => readDiscoveryCursor("e30", "games", scope, "radius", now));
});

test("keyset pages cover public games and venues with equal names, distances and sub-millisecond times", async () => {
  await db.exec("reset role");
  try {
    await db.exec(`
      insert into sportmap.venues(id,city_id,name,area,point,is_public)
      select 'page-court-'||i, city_id, 'Sân kiểm tra trùng tên', area, point, i <= 107
      from sportmap.venues cross join generate_series(1,108) i where id = 'sample-thao-dien';
      insert into sportmap.venue_sports(venue_id,sport_id)
      select id,'swimming' from sportmap.venues where id like 'page-court-%';
      insert into sportmap.games(id,sport_id,venue_id,title_vi,title_en,starts_at,open_slots,level,fee_minor,status)
      select 'page-game-'||i,'swimming','page-court-'||i,'Kèo thử','Test game',
        date_trunc('second',now())+interval '10 hours'+(i%3)*interval '1 microsecond',1,'all',0,'open'
      from generate_series(1,108) i;
      set role sportmap_discovery_reader;
    `);
    const anchor = new Date();
    for (const area of [{ mode: "radius", center, radiusKm: 1 }, { mode: "bounds", bounds }]) {
      const filters = { area, sportId: "swimming" };
      const readAll = async (read, extract) => {
        const ids = [];
        let position;
        for (let index = 0; index < 3; index++) {
          const rows = await execute(read(position));
          const page = rows.slice(0, discoveryResultLimit).map(extract);
          ids.push(...page.map((item) => item.id));
          if (rows.length <= discoveryResultLimit) return ids;
          position = page.at(-1);
        }
        assert.fail("Expected at most three result pages");
      };
      const games = await readAll((after) => discoverGamesQuery(countryCode, filters, anchor, after),
        ({ game, distanceKm, sortTime }) => ({ id: game.id, distanceKm, startsAt: sortTime }));
      const venues = await readAll((after) => discoverVenuesQuery(countryCode, filters, after),
        ({ venue, distanceKm, sortName }) => ({ id: venue.id, distanceKm, sortName }));
      const ids = Array.from({ length: 107 }, (_, i) => i + 1);
      const expectedGames = [...ids].sort((a, b) => a % 3 - b % 3 || String(a).localeCompare(String(b)))
        .map((id) => "page-game-" + id);
      assert.deepEqual(games.filter((id) => id.startsWith("page-game-")), expectedGames);
      assert.deepEqual(venues.filter((id) => id.startsWith("page-court-")), ids.map((id) => "page-court-" + id).sort());
    }
  } finally {
    await db.exec(`
      reset role;
      delete from sportmap.games where id like 'page-game-%';
      delete from sportmap.venue_sports where venue_id like 'page-court-%';
      delete from sportmap.venues where id like 'page-court-%';
      set role sportmap_discovery_reader;
    `);
  }
});

test("exact venue filters before paging under reader permissions and preserves spatial and country scope", async () => {
  await db.exec("reset role");
  try {
    await db.exec(`
      insert into sportmap.games(id,sport_id,venue_id,title_vi,title_en,starts_at,open_slots,level,fee_minor,status)
      select 'exact-game-'||i,'swimming','sample-thao-dien','Exact venue','Exact venue',
        now()+interval '12 hours'+i*interval '1 microsecond',1,'all',0,'open'
      from generate_series(1,57) i;
      set role sportmap_discovery_reader;
    `);
    const input = { area: { mode: "radius", center, radiusKm: 1 }, sportId: "swimming", venueId: "sample-thao-dien" };
    const anchor = new Date();
    const page = await execute(discoverGamesQuery("VN", input, anchor));
    assert.equal(page.length, 51);
    assert.ok(page.every(row => row.game.venue.id === input.venueId));
    const last = page[49];
    const second = await execute(discoverGamesQuery("VN", input, anchor, { id: last.game.id, startsAt: last.sortTime, distanceKm: last.distanceKm }));
    assert.equal(second.length, 7);
    assert.equal(new Set([...page.slice(0,50), ...second].map(row => row.game.id)).size, 57);
    for (const venueId of ["private-venue", "missing", "sample-thao-dien' OR true --"]) {
      assert.deepEqual(await execute(discoverGamesQuery("VN", { ...input, venueId }, anchor)), []);
    }
    assert.deepEqual(await execute(discoverGamesQuery("XX", input, anchor)), []);
    assert.deepEqual(await execute(discoverGamesQuery("VN", { ...input, area: { mode: "radius", center: { lng: 105, lat: 21 }, radiusKm: 1 } }, anchor)), []);
  } finally {
    await db.exec("reset role; delete from sportmap.games where id like 'exact-game-%'; set role sportmap_discovery_reader;");
  }
});

test("reads real geography, localized sports and public anchors using the restricted role", async () => {
  const [row] = await execute(discoveryCountryQuery(countryCode));
  assert.equal(row.country.timeZone, "Asia/Ho_Chi_Minh");
  const places = await execute(discoveryPlacesQuery(countryCode, ["ha", "noi"]));
  assert.ok(places.some(place => place.id === "city:ha-noi"));
  assert.ok((await execute(discoveryPlacesQuery(countryCode, ["thao", "dien"]))).some(place => place.id === "venue:sample-thao-dien"));
  assert.deepEqual(await execute(discoveryPlacesQuery(countryCode, ["private", "test"])), []);
  assert.deepEqual(await execute(discoveryPlacesQuery("XX", ["ha"])), []);
  assert.deepEqual(row.country.bounds, vietnam);
  assert.deepEqual((await execute(discoverySportsQuery)).map(({ id }) => id), [
    "football", "badminton", "pickleball", "basketball", "tennis", "running", "cycling", "swimming", "billiards",
  ]);
  assert.deepEqual((await execute(discoveryAnchorsQuery(countryCode))).map(({ id }) => id).sort(), ["can-tho", "da-nang", "ha-noi", "ho-chi-minh-city"]);
});

test("catalog combines country, anchors and sports under the reader without changing order", async () => {
  const [catalog] = await execute(discoveryCatalogQuery(countryCode));
  const [country] = await execute(discoveryCountryQuery(countryCode));
  assert.deepEqual(catalog, { ...country,
    anchors: await execute(discoveryAnchorsQuery(countryCode)),
    sports: await execute(discoverySportsQuery),
  });
  assert.deepEqual(await execute(discoveryCatalogQuery("XX")), []);
});

test("venue scan finds public catalog places without games and filters by area, sport and country", async () => {
  await db.exec("reset role");
  await db.exec(`
    insert into sportmap.venues (id, city_id, name, area, point, is_public)
    select 'qa-empty-court', city_id, 'Sân thử không có kèo', area, point, true
    from sportmap.venues where id = 'sample-thao-dien';
    insert into sportmap.venue_sports (venue_id, sport_id)
    values ('qa-empty-court', 'badminton'), ('private-venue', 'badminton');
    set role sportmap_discovery_reader;
  `);
  try {
    const area = { mode: "radius", center, radiusKm: 1 };
    const query = { area, sportId: "badminton" };
    const rows = await execute(discoverVenuesQuery("VN", query));
    const empty = rows.find(({ venue }) => venue.id === "qa-empty-court");
    assert.equal(empty.distanceKm, 0);
    assert.deepEqual(empty.venue.sportIds, ["badminton"]);
    assert.deepEqual(Object.keys(empty.venue).sort(), ["area", "city", "cityId", "id", "name", "point", "sportIds", "timeZone"]);
    assert.ok(rows.every(({ venue }) => venue.id !== "private-venue"));
    assert.ok((await execute(discoverGamesQuery("VN", query, new Date()))).every(({ game }) => game.venue.id !== "qa-empty-court"));
    assert.ok((await execute(discoverVenuesQuery("VN", { area, sportId: "pickleball" }))).every(({ venue }) => venue.id !== "qa-empty-court"));
    assert.deepEqual(await execute(discoverVenuesQuery("VN", { area: { mode: "bounds", bounds: { west: 102, east: 103, south: 18, north: 19 } } })), []);
    assert.deepEqual(await execute(discoverVenuesQuery("XX", query)), []);
  } finally {
    await db.exec("reset role");
    await db.exec("delete from sportmap.venue_sports where venue_id in ('qa-empty-court', 'private-venue'); delete from sportmap.venues where id = 'qa-empty-court'; set role sportmap_discovery_reader;");
  }
});

test("waitlist discovery exposes only future public full games through a limited reader view", async () => {
  await db.exec("reset role");
  const host = randomUUID();
  await db.query("insert into auth.users (id) values ($1)", [host]);
  await db.query(`
    update sportmap.games set host_user_id = $1, open_slots = 0
    where id in ('full-game', 'draft-game', 'past-game', 'private-game')
  `, [host]);
  await db.exec("set role sportmap_discovery_reader");
  try {
    const query = { area: { mode: "bounds", bounds }, sportId: "badminton", waitlistOnly: true };
    const rows = await execute(discoverGamesQuery("VN", query, new Date()));
    assert.deepEqual(rows.map(({ game }) => [game.id, game.openSlots, game.acceptsRequests]), [["full-game", 0, true]]);
    assert.ok(rows.every(({ game }) => !("host_user_id" in game) && !("hostUserId" in game)));
    assert.deepEqual((await db.query("select id from sportmap.games where id='full-game'")).rows, []);
    await assert.rejects(db.query("select host_user_id from sportmap.discovery_waitlist_games"), /does not exist/);
    await assert.rejects(db.query("update sportmap.discovery_waitlist_games set open_slots=2"), /permission denied|cannot update view/);
    assert.deepEqual((await db.query(`select
      has_table_privilege('anon','sportmap.discovery_waitlist_games','select') as anon,
      has_table_privilege('authenticated','sportmap.discovery_waitlist_games','select') as authenticated,
      has_table_privilege('sportmap_discovery_reader','sportmap.discovery_waitlist_games','update') as reader_write
    `)).rows, [{ anon: false, authenticated: false, reader_write: false }]);
    await db.exec("reset role; update sportmap.countries set waitlist_enabled=false where code='VN'; set role sportmap_discovery_reader;");
    assert.deepEqual(await execute(discoverGamesQuery("VN", query, new Date())), []);
  } finally {
    await db.exec("reset role; update sportmap.countries set waitlist_enabled=true where code='VN';");
    await db.query(`update sportmap.games set host_user_id=null,
      open_slots=case when id='full-game' then 0 else 3 end where host_user_id=$1`, [host]);
    await db.query("delete from auth.users where id=$1", [host]);
    await db.exec("set role sportmap_discovery_reader");
  }
});

test("tonight includes 18:00 and excludes midnight in the venue timezone", async () => {
  await db.exec("reset role");
  // RLS also filters against the database clock, so all fixture rows must be future-dated.
  const day = new Date(Date.now() + 3 * 86400000).toISOString().slice(0, 10);
  const games = [
    ["qa-before-tonight", day + "T10:59:59Z"],
    ["qa-start-tonight", day + "T11:00:00Z"],
    ["qa-end-tonight", day + "T16:59:59Z"],
    ["qa-next-day", day + "T17:00:00Z"],
  ];
  try {
    for (const [id, starts] of games) {
      await db.query(`insert into sportmap.games
        (id,sport_id,venue_id,title_vi,title_en,starts_at,open_slots,level,fee_minor,status)
        values ($1,'badminton','sample-thao-dien',$1,$1,$2,2,'all',0,'open')`, [id, starts]);
    }
    await db.exec("set role sportmap_discovery_reader");
    const query = { area: { mode: "bounds", bounds }, tonight: true };
    const rows = await execute(discoverGamesQuery(countryCode, query, new Date(day + "T10:00:00Z")));
    const ids = new Set(games.map(([id]) => id));
    assert.deepEqual(rows.map(row => row.game.id).filter(id => ids.has(id)), ["qa-start-tonight", "qa-end-tonight"]);
    const late = await execute(discoverGamesQuery(countryCode, query, new Date(day + "T11:30:00Z")));
    assert.deepEqual(late.map(row => row.game.id).filter(id => ids.has(id)), ["qa-end-tonight"]);
  } finally {
    await db.exec("reset role");
    await db.query("delete from sportmap.games where id=any($1::text[])", [games.map(([id]) => id)]);
    await db.exec("set role sportmap_discovery_reader");
  }
});

test("PostGIS filters by meters, bounds, sport and country and sorts results by distance", async () => {
  const scan = (area, filters = {}, country = countryCode) =>
    execute(discoverGamesQuery(country, { area, ...filters }, new Date()));
  const nearby = await scan({ mode: "radius", center, radiusKm: 1 });
  assert.deepEqual(nearby.map(({ game }) => game.id), ["sample-badminton", "sample-pickleball-doubles"]);
  assert(nearby.every(({ distanceKm }) => distanceKm === 0));
  const threeKm = await scan({ mode: "radius", center, radiusKm: 3 });
  assert.equal(threeKm.length, 4);
  assert(threeKm[2].distanceKm > 1 && threeKm[2].distanceKm < threeKm[3].distanceKm);
  const visible = await scan({ mode: "bounds", bounds }, { sportId: "football" });
  assert.deepEqual(visible.map(({ game }) => game.id), ["sample-football"]);
  assert.equal(visible[0].distanceKm, null);
  assert.ok(!Object.hasOwn(visible[0].game, "feeMinor"));
  const nationwide = await scan({ mode: "bounds", bounds: vietnam });
  assert.deepEqual([...new Set(nationwide.map(({ game }) => game.venue.city))].sort(), [
    "Cần Thơ", "Hà Nội", "TP. Hồ Chí Minh", "Đà Nẵng",
  ]);
  const hanoi = await scan({ mode: "radius", center: { lng: 105.824, lat: 21.031 }, radiusKm: 3 });
  assert.deepEqual(hanoi.map(({ game }) => game.id), ["sample-ha-noi"]);
  assert.equal(hanoi[0].game.timeZone, "Asia/Ho_Chi_Minh");
  assert.deepEqual(await scan({ mode: "bounds", bounds }, {}, "ZZ"), []);
});

test("database permissions block writes, nonpublic games and access by the anonymous role", async () => {
  const visible = await db.query("select id from sportmap.games order by id");
  assert.deepEqual(visible.rows.map(({ id }) => id), [
    "sample-badminton", "sample-can-tho", "sample-da-nang", "sample-football", "sample-ha-noi",
    "sample-pickleball", "sample-pickleball-doubles",
  ]);
  await assert.rejects(db.query("update sportmap.games set open_slots = 100"), /permission denied/);
  await db.exec("reset role; set role anon");
  try {
    await assert.rejects(db.query("select * from sportmap.venues"), /permission denied/);
  } finally {
    await db.exec("reset role; set role sportmap_discovery_reader");
  }
});

test("query reads one extra row so the API can signal a capped result", async () => {
  await db.exec(`
    reset role;
    insert into sportmap.games
    select 'more-' || id, 'badminton', 'sample-thao-dien', 'Test', 'Test', now() + interval '1 hour', 1, 'all', 0, 'open'
    from generate_series(1, 70) id;
    set role sportmap_discovery_reader;
  `);
  const rows = await execute(discoverGamesQuery(countryCode, { area: { mode: "bounds", bounds } }, new Date()));
  assert.equal(rows.length, discoveryResultLimit + 1);
});

const host = "f1111111-1111-4111-8111-111111111111";
const first = "f2222222-2222-4222-8222-222222222222";
const second = "f3333333-3333-4333-8333-333333333333";

async function asPlayer(player) {
  await db.exec("reset role; set role authenticated");
  await db.query("select set_config('request.jwt.claim.sub', $1, false)", [player]);
}

async function slot(functionName, args) {
  const params = args.map((_, index) => "$" + (index + 1)).join(", ");
  const result = await db.query(`select public.${functionName}(${params}) as status`, args);
  return result.rows[0].status;
}

test("auth RPCs isolate players and serialize use of the final slot", async () => {
  await db.exec("reset role");
  await db.query("insert into auth.users (id) values ($1), ($2), ($3)", [host, first, second]);
  await db.query("update sportmap.games set host_user_id = $1 where id = 'sample-football'", [host]);
  await db.exec("set role anon");
  await assert.rejects(db.query("select public.sportmap_request_slot('sample-football')"), /permission denied/);

  await asPlayer(first);
  assert.equal(await slot("sportmap_request_slot", ["sample-football"]), "pending");
  assert.equal(await slot("sportmap_request_slot", ["sample-football"]), "pending");
  assert.equal(await slot("sportmap_decide_slot", ["sample-football", first, true]), "forbidden");
  assert.equal((await db.query("select * from public.sportmap_my_slots()")).rows.length, 1);
  assert.equal((await db.query("select * from public.sportmap_host_queue()")).rows.length, 0);

  await asPlayer(second);
  assert.equal((await db.query("select * from public.sportmap_my_slots()")).rows.length, 0);
  assert.equal(await slot("sportmap_request_slot", ["sample-football"]), "pending");

  await asPlayer(host);
  assert.equal((await db.query("select * from public.sportmap_host_queue()")).rows.length, 2);
  assert.equal(await slot("sportmap_decide_slot", ["sample-football", first, true]), "confirmed");
  assert.equal(await slot("sportmap_decide_slot", ["sample-football", first, true]), "confirmed");
  assert.equal(await slot("sportmap_decide_slot", ["sample-football", second, true]), "full");

  await asPlayer(first);
  assert.equal(await slot("sportmap_withdraw_slot", ["sample-football"]), "withdrawn");
  assert.equal(await slot("sportmap_withdraw_slot", ["sample-football"]), "withdrawn");
  await asPlayer(host);
  assert.equal(await slot("sportmap_decide_slot", ["sample-football", second, true]), "confirmed");

  await db.exec("reset role");
  assert.equal((await db.query("select open_slots from sportmap.games where id = 'sample-football'")).rows[0].open_slots, 0);
  await db.query("delete from auth.users where id = $1", [second]);
  assert.equal((await db.query("select open_slots from sportmap.games where id = 'sample-football'")).rows[0].open_slots, 1);
  await db.exec("set role sportmap_discovery_reader");
  await assert.rejects(db.query("select host_user_id from sportmap.games"), /permission denied/);
  await assert.rejects(db.query("select * from sportmap.participations"), /permission denied/);
});

test("create game enforces public venues, the rollout flag and authenticated ownership", async () => {
  await db.exec("reset role");
  const [{ local_time, utc_time }] = (await db.query(`
    select to_char((now() + interval '1 day') at time zone 'Asia/Ho_Chi_Minh', 'YYYY-MM-DD"T"HH24:MI') as local_time,
      to_char((now() + interval '1 day') at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI') as utc_time
  `)).rows;
  const requestId = "7501e087-8663-4cd6-9ce2-5212502710cc";
  const args = [requestId, "football", "sample-venue-ha-noi", local_time, 2, "all"];
  const create = (values = args) => slot("sportmap_create_game", values);

  await db.exec("set role anon");
  await assert.rejects(create(), /permission denied/);
  await asPlayer("");
  assert.equal(await create(), "forbidden");
  await asPlayer(host);
  await assert.rejects(db.query("insert into sportmap.games default values"), /permission denied/);
  assert.equal(await create(args.with(2, "private-venue")), "invalid");
  assert.equal(await create(args.with(2, "sample-swimming")), "invalid");
  assert.equal(await create(args.with(4, 23)), "invalid");
  assert.equal(await create(args.with(3, "2000-01-01T12:00")), "invalid");

  await db.exec("reset role; update sportmap.countries set game_creation_enabled = false where code = 'VN'");
  await asPlayer(host);
  assert.equal(await create(), "invalid");
  await db.exec("reset role; update sportmap.countries set game_creation_enabled = true where code = 'VN'");
  await asPlayer(host);
  assert.equal(await create(), "created");
  assert.equal(await create(), "created");
  await asPlayer(first);
  assert.equal(await create(), "invalid");

  await db.exec("reset role");
  const created = await db.query(`
    select host_user_id, open_slots, to_char(starts_at at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI') as utc_time
    from sportmap.games where id = $1
  `, ["game-" + requestId]);
  assert.deepEqual(created.rows, [{ host_user_id: host, open_slots: 2, utc_time }]);
  await db.exec("set role sportmap_discovery_reader");
  const nearby = await execute(discoverGamesQuery(countryCode, {
    area: { mode: "radius", center: { lng: 105.824, lat: 21.031 }, radiusKm: 3 },
  }, new Date()));
  assert.ok(nearby.some(({ game }) => game.id === "game-" + requestId && game.acceptsRequests));
});

test("a published link has a limited projection and only the host can cancel", async () => {
  await db.exec("reset role");
  await db.query(`
    insert into sportmap.games
      (id, sport_id, venue_id, title_vi, title_en, starts_at, open_slots, level, fee_minor, status, host_user_id)
    values ('cancel-test', 'football', 'sample-venue-ha-noi', 'Cancel test', 'Cancel test',
      now() + interval '1 day', 1, 'all', 0, 'open', $1)
  `, [host]);
  await db.exec("set role anon");
  await assert.rejects(slot("sportmap_cancel_game", ["cancel-test", "weather"]), /permission denied/);
  await asPlayer(first);
  assert.equal(await slot("sportmap_request_slot", ["cancel-test"]), "pending");
  assert.equal(await slot("sportmap_cancel_game", ["cancel-test", "weather"]), "forbidden");
  assert.equal((await db.query("select * from public.sportmap_hosted_games()")).rows.length, 0);
  await asPlayer(host);
  assert.equal(await slot("sportmap_decide_slot", ["cancel-test", first, true]), "confirmed");
  await db.exec("reset role; set role sportmap_discovery_reader");
  const details = (id) => db.query("select * from sportmap.public_game($1)", [id]).then(({ rows }) => rows);
  const [full] = await details("cancel-test");
  assert.equal(full.state, "full");
  assert.equal(full.open_slots, 0);
  assert.ok(!Object.hasOwn(full, "host_user_id"));
  assert.deepEqual(await details("draft-game"), []);
  assert.deepEqual(await details("private-game"), []);

  await asPlayer(host);
  assert.equal(await slot("sportmap_cancel_game", ["cancel-test", "weather"]), "cancelled");
  assert.equal(await slot("sportmap_cancel_game", ["cancel-test", "other"]), "cancelled");
  await asPlayer(first);
  assert.equal((await db.query("select status from public.sportmap_my_slots() where game_id = 'cancel-test'")).rows[0].status, "cancelled");
  assert.equal(await slot("sportmap_withdraw_slot", ["cancel-test"]), "unavailable");
  assert.equal(await slot("sportmap_request_slot", ["cancel-test"]), "unavailable");
  await db.exec("reset role; set role sportmap_discovery_reader");
  const [cancelled] = await details("cancel-test");
  assert.equal(cancelled.state, "cancelled");
  assert.equal(cancelled.cancellation_reason, "weather");
  assert.equal((await db.query("select id from sportmap.games where id = 'cancel-test'")).rows.length, 0);
});

test("waitlist reserves the released slot, expires the first offer and advances in signup order", async () => {
  const other = "f4444444-4444-4444-8444-444444444444";
  const late = "f5555555-5555-4555-8555-555555555555";
  const original = "f6666666-6666-4666-8666-666666666666";
  const game = "waitlist-test";
  await db.exec("reset role");
  await db.query("insert into auth.users (id) values ($1), ($2), ($3)", [other, late, original]);
  await db.query(`
    insert into sportmap.games
      (id, sport_id, venue_id, title_vi, title_en, starts_at, open_slots, level, fee_minor, status, host_user_id)
    values ($1, 'football', 'sample-venue-ha-noi', 'Waitlist test', 'Waitlist test',
      now() + interval '1 day', 1, 'all', 0, 'open', $2)
  `, [game, host]);
  await asPlayer(original);
  assert.equal(await slot("sportmap_request_slot", [game]), "pending");
  await asPlayer(host);
  assert.equal(await slot("sportmap_decide_slot", [game, original, true]), "confirmed");
  await asPlayer(first);
  assert.equal(await slot("sportmap_request_slot", [game]), "waitlisted");
  assert.equal(await slot("sportmap_request_slot", [game]), "waitlisted");
  await asPlayer(other);
  assert.equal(await slot("sportmap_request_slot", [game]), "waitlisted");
  await asPlayer(late);
  assert.equal(await slot("sportmap_request_slot", [game]), "waitlisted");
  assert.equal(await slot("sportmap_claim_waitlist", [game]), "unavailable");
  await assert.rejects(db.query("select sportmap.sweep_waitlists()"), /permission denied/);

  await asPlayer(original);
  assert.equal(await slot("sportmap_withdraw_slot", [game]), "withdrawn");
  await asPlayer(first);
  assert.equal((await db.query("select * from public.sportmap_my_waitlist_offers()")).rows[0]?.game_id, game);
  await asPlayer(other);
  assert.deepEqual((await db.query("select * from public.sportmap_my_waitlist_offers()")).rows, []);
  assert.equal(await slot("sportmap_claim_waitlist", [game]), "unavailable");

  await db.exec("reset role");
  const capacity = async () => (await db.query("select open_slots from sportmap.games where id = $1", [game])).rows[0].open_slots;
  assert.equal(await capacity(), 0);
  await db.query("update sportmap.participations set offer_expires_at = now() - interval '1 second' where game_id = $1 and status = 'offered'", [game]);
  await db.query("select sportmap.sweep_waitlists()");
  assert.equal(await capacity(), 0);
  await asPlayer(first);
  assert.equal(await slot("sportmap_claim_waitlist", [game]), "expired");
  await asPlayer(other);
  assert.equal((await db.query("select * from public.sportmap_my_waitlist_offers()")).rows[0]?.game_id, game);
  assert.equal(await slot("sportmap_withdraw_slot", [game]), "withdrawn");
  await asPlayer(late);
  assert.equal(await slot("sportmap_claim_waitlist", [game]), "confirmed");
  assert.equal(await slot("sportmap_claim_waitlist", [game]), "confirmed");

  await db.exec("reset role");
  assert.equal(await capacity(), 0);
  assert.equal((await db.query("select count(*)::int as total from sportmap.participations where game_id = $1 and status = 'confirmed'", [game])).rows[0].total, 1);
});

test("rescheduling invalidates stale forms, preserves a held seat and releases expired reconfirmations", async () => {
  const game = "schedule-test";
  const another = "f7777777-7777-4777-8777-777777777777";
  await db.exec("reset role");
  await db.query("insert into auth.users (id) values ($1)", [another]);
  await db.query(`
    insert into sportmap.games
      (id, sport_id, venue_id, title_vi, title_en, starts_at, open_slots, level, fee_minor, status, host_user_id)
    values ($1, 'football', 'sample-venue-ha-noi', 'Schedule test', 'Schedule test',
      now() + interval '1 day', 2, 'all', 0, 'open', $2)
  `, [game, host]);
  const [{ start }] = (await db.query(`
    select to_char((now() + interval '2 days') at time zone 'Asia/Ho_Chi_Minh', 'YYYY-MM-DD"T"HH24:MI') as start
  `)).rows;
  const edit = [game, 0, "sample-venue-da-nang", start];

  await asPlayer(first);
  assert.equal(await slot("sportmap_request_slot", [game]), "pending");
  assert.equal(await slot("sportmap_reschedule_game", edit), "forbidden");
  assert.equal((await db.query("select * from public.sportmap_editable_game($1)", [game])).rows.length, 0);
  await asPlayer(another);
  assert.equal(await slot("sportmap_request_slot", [game]), "pending");
  await asPlayer(host);
  assert.equal(await slot("sportmap_decide_slot", [game, first, true]), "confirmed");
  assert.equal(await slot("sportmap_reschedule_game", edit.with(2, "private-venue")), "invalid");
  assert.equal(await slot("sportmap_reschedule_game", edit.with(2, "sample-swimming")), "invalid");
  assert.equal(await slot("sportmap_reschedule_game", edit), "rescheduled");
  assert.equal(await slot("sportmap_reschedule_game", edit), "stale");
  assert.equal(await slot("sportmap_decide_slot", [game, another, true]), "stale");

  await asPlayer(first);
  const mine = async () => (await db.query("select * from public.sportmap_my_slots() where game_id = $1", [game])).rows[0];
  const held = await mine();
  assert.equal(held.status, "needs_reconfirmation");
  assert.equal(held.schedule_revision, 1);
  assert.ok(!Object.hasOwn(held, "fee_minor"));
  assert.ok(held.reconfirm_by);
  assert.equal(await slot("sportmap_reconfirm_slot", [game, 0]), "stale");
  assert.equal(await slot("sportmap_reconfirm_slot", [game, 1]), "confirmed");
  assert.equal(await slot("sportmap_reconfirm_slot", [game, 1]), "confirmed");
  await asPlayer(another);
  assert.equal((await mine()).status, "schedule_changed");
  assert.equal(await slot("sportmap_request_slot", [game, 0]), "stale");
  assert.equal(await slot("sportmap_request_slot", [game, 1]), "pending");

  await asPlayer(host);
  assert.equal(await slot("sportmap_reschedule_game", edit.with(1, 1)), "unchanged");
  await assert.rejects(slot("sportmap_reschedule_game", [...edit.with(1, 1),45000]), /does not exist/);
  const later = new Date(Date.parse(start + "Z") + 3600_000).toISOString().slice(0, 16);
  assert.equal(await slot("sportmap_reschedule_game", edit.with(1, 1).with(3, later)), "rescheduled");
  await db.exec("reset role");
  assert.equal((await db.query("select count(*)::int as count from sportmap.game_schedule_history where game_id = $1", [game])).rows[0].count, 2);
  await db.query("update sportmap.participations set offer_expires_at = now() - interval '1 second' where game_id = $1 and player_id = $2", [game, first]);
  await db.query("select sportmap.sweep_waitlists()");
  await asPlayer(first);
  assert.equal(await slot("sportmap_reconfirm_slot", [game, 2]), "expired");

  await db.exec("reset role; set role sportmap_discovery_reader");
  const [publicGame] = (await db.query("select * from sportmap.public_game($1)", [game])).rows;
  assert.equal(publicGame.city, "Đà Nẵng");
  assert.equal(publicGame.open_slots, 2);
  await assert.rejects(db.query("select * from sportmap.game_schedule_history"), /permission denied/);
});

test("a catalog row can supply a new sport icon and support game creation", async () => {
  await db.exec("reset role");
  await db.query(`
    insert into sportmap.sports (id, name_vi, name_en, icon, color, min_players, max_players)
    values ('table-tennis', 'Bóng bàn', 'Table tennis', '🏓', 'blue', 2, 4)
  `);
  const [{ start }] = (await db.query(`
    select to_char((now() + interval '1 day') at time zone 'Asia/Ho_Chi_Minh', 'YYYY-MM-DD"T"HH24:MI') as start
  `)).rows;
  const request = ["7cb16d7a-51b3-4630-bc21-103da32f6cd2", "table-tennis", "sample-thao-dien", start, 2, "all"];
  await db.exec("set role sportmap_discovery_reader");
  assert.equal((await execute(discoverySportsQuery)).find(({ id }) => id === "table-tennis")?.icon, "🏓");
  await asPlayer(host);
  assert.equal(await slot("sportmap_create_game", request), "invalid");
  await db.exec("reset role");
  await db.query("insert into sportmap.venue_sports values ('sample-thao-dien', 'table-tennis')");
  await asPlayer(host);
  assert.equal(await slot("sportmap_create_game", request), "created");
});

test("game events project inbox items only to the recipient and cannot be marked by another user", async () => {
  await db.exec("reset role; set role anon");
  await assert.rejects(db.query("select * from public.sportmap_my_game_inbox()"), /permission denied/);
  await asPlayer(host);
  const [hostNotice] = (await db.query(`
    select * from public.sportmap_my_game_inbox() where game_id = 'cancel-test' and kind = 'SlotRequested'
  `)).rows;
  assert.ok(hostNotice && !hostNotice.is_read);
  await asPlayer(first);
  const { rows } = await db.query("select * from public.sportmap_my_game_inbox()");
  assert.ok(rows.some(({ game_id, kind }) => game_id === "cancel-test" && kind === "GameCancelled"));
  assert.ok(rows.some(({ game_id, kind }) => game_id === "schedule-test" && kind === "GameRescheduled"));
  assert.ok(rows.some(({ game_id, kind }) => game_id === "waitlist-test" && kind === "WaitlistOffered"));
  assert.ok(!rows.some(({ event_id }) => event_id === hostNotice.event_id));
  await db.query("select public.sportmap_read_game_inbox($1)", [hostNotice.event_id]);
  await asPlayer(host);
  const checkRead = async () => (await db.query("select is_read from public.sportmap_my_game_inbox() where event_id = $1", [hostNotice.event_id])).rows[0].is_read;
  assert.equal(await checkRead(), false);
  await db.query("select public.sportmap_read_game_inbox($1)", [hostNotice.event_id]);
  await db.query("select public.sportmap_read_game_inbox($1)", [hostNotice.event_id]);
  assert.equal(await checkRead(), true);
  await db.exec("reset role; set role sportmap_discovery_reader");
  await assert.rejects(db.query("select * from sportmap.game_events"), /permission denied/);
});

test("sport choices are scoped to the selected sport and game prices stay private", async () => {
  await db.exec("reset role");
  const [{ start }] = (await db.query(`
    select to_char((now() + interval '1 day') at time zone 'Asia/Ho_Chi_Minh', 'YYYY-MM-DD"T"HH24:MI') as start
  `)).rows;
  const requestId = "7cc8ca7f-4810-4dce-b60c-84a80e01a986";
  const args = [requestId, "football", "sample-binh-thanh", start, 1, "all"];
  await asPlayer(host);
  assert.equal(await slot("sportmap_create_game", [...args, JSON.stringify({ pace: "easy" })]), "invalid");
  assert.equal(await slot("sportmap_create_game", [...args, JSON.stringify({ format: "doubles" })]), "invalid");
  assert.equal(await slot("sportmap_create_game", [...args, JSON.stringify({ format: "7v7", position: "goalkeeper" })]), "created");
  await db.exec("reset role");
  const gameId = "game-" + requestId;
  assert.equal((await db.query("select fee_minor from sportmap.games where id = $1", [gameId])).rows[0].fee_minor, 0);
  await db.exec("set role sportmap_discovery_reader");
  const [game] = (await db.query("select * from sportmap.public_game($1)", [gameId])).rows;
  assert.deepEqual(game.choices.map(({ value }) => value.vi), ["Sân 7", "Thủ môn"]);
  assert.ok(!Object.hasOwn(game, "fee_minor"));
  await assert.rejects(db.query("select fee_minor from sportmap.games"), /permission denied/);
});

test("billiards supports its own formats and blocks contact details in public descriptions", async () => {
  await db.exec("reset role");
  const [{ start }] = (await db.query(`
    select to_char((now() + interval '1 day') at time zone 'Asia/Ho_Chi_Minh', 'YYYY-MM-DD"T"HH24:MI') as start
  `)).rows;
  const requestId = "38be885b-a0de-48e2-b918-a4490ec6a770";
  const choices = JSON.stringify({ format: "carom-3", style: "social" });
  const params = [requestId, "billiards", "sample-billiards", start, 2, "all", choices];
  await asPlayer(host);
  for (const description of ["Liên hệ 090 123 4567", "a@example.test", "https://example.test", "a".repeat(501)]) {
    assert.equal(await slot("sportmap_create_game", [...params, description]), "invalid_description");
  }
  assert.equal(await slot("sportmap_create_game", [...params, "Gặp ở bàn số 2.\r\nMang cơ nếu có."]), "created");
  const gameId = "game-" + requestId;
  assert.equal(await slot("sportmap_is_game_host", [gameId]), true);
  await asPlayer(first);
  assert.equal(await slot("sportmap_is_game_host", [gameId]), false);

  await db.exec("reset role; set role sportmap_discovery_reader");
  const [game] = (await db.query("select * from sportmap.public_game($1)", [gameId])).rows;
  assert.equal(game.description, "Gặp ở bàn số 2.\nMang cơ nếu có.");
  assert.equal(game.choices[0].value.vi, "Carom 3 băng");
});

test("nearby players are anonymous and chat requires mutual consent", async () => {
  const [viewer, first, second, third, outsider] = Array.from({ length: 5 }, () => randomUUID());
  await db.exec("reset role");
  await db.query("insert into auth.users (id) select unnest($1::uuid[])", [[viewer, first, second, third, outsider]]);
  const save = (show, city = "ho-chi-minh-city") =>
    slot("sportmap_save_area_profile", [city, show, "weekend", "social", ["badminton"], "Private address test", "", "", "{}", "v1:14335:4789"]);
  await asPlayer(viewer);
  assert.equal(await save(true), "saved");
  await asPlayer(first);
  assert.equal(await save(true), "saved");
  await asPlayer(second);
  assert.equal(await save(true), "saved");
  await asPlayer(third);
  assert.equal(await save(false), "saved");
  const scan = (sport = "badminton", lng = 106.719, lat = 10.785) =>
    slot("sportmap_find_players", ["VN", sport, lng, lat, 3]);
  await asPlayer(viewer);
  assert.deepEqual((await scan()).players, []);
  await asPlayer(third);
  assert.equal(await save(true), "saved");
  await asPlayer(viewer);
  assert.deepEqual((await scan("football")).players, []);
  assert.deepEqual((await scan("badminton",105.824,21.031)).players, []);
  const results = (await scan()).players;
  assert.equal(results.length, 3);
  assert.equal(results[0].city, "TP. Hồ Chí Minh");
  const exposed = JSON.stringify(results);
  assert.ok(!exposed.includes(first) && !exposed.includes("Private address") && !exposed.includes("lat"));
  await db.exec("reset role");
  const [{ id: profile }] = (await db.query("select id from sportmap.player_profiles where user_id = $1", [first])).rows;
  await asPlayer(viewer);
  assert.equal(await slot("sportmap_invite_player", [profile, "badminton"]), "sent");
  const [{ id: invite }] = (await db.query("select id from public.sportmap_my_player_invites()")).rows;
  assert.equal(await slot("sportmap_player_thread", [invite]), null);
  assert.equal(await slot("sportmap_send_player_message", [invite, "Xin chào"]), "unavailable");
  assert.equal(await slot("sportmap_answer_player_invite", [invite, "accepted"]), "unavailable");

  await asPlayer(first);
  assert.equal(await slot("sportmap_answer_player_invite", [invite, "accepted"]), "saved");
  assert.equal(await slot("sportmap_send_player_message", [invite, "Hẹn ở sân công cộng"]), "saved");
  await asPlayer(outsider);
  assert.equal(await slot("sportmap_player_thread", [invite]), null);
  assert.equal(await slot("sportmap_send_player_message", [invite, "Xin chào"]), "unavailable");
  await asPlayer(viewer);
  assert.deepEqual((await slot("sportmap_player_thread", [invite])).messages.map(({ text, mine }) => [text, mine]), [["Hẹn ở sân công cộng", false]]);
  assert.equal(await slot("sportmap_answer_player_invite", [invite, "blocked"]), "saved");
  await asPlayer(first);
  assert.equal(await slot("sportmap_player_thread", [invite]), null);
  assert.equal(await slot("sportmap_send_player_message", [invite, "Xin chào"]), "unavailable");
  assert.equal(await save(false), "saved");
  await asPlayer(viewer);
  assert.deepEqual((await scan()).players, []);
});

test("sign-in destinations cannot redirect outside SportMap", () => {
  assert.equal(signInDestination("/games/new"), "/games/new");
  assert.equal(signInDestination("/games/sample-football/chat"), "/games/sample-football/chat");
  assert.equal(signInDestination("/games/sample-football/edit"), "/games/sample-football/edit");
  assert.equal(signInDestination("/games/sample-football/join"), "/games/sample-football/join");
  for (const value of ["//outside.example", "https://outside.example", "/games/a/join?next=//outside.example", "/games/../join", "/games/a/join\n", null]) {
    assert.equal(signInDestination(value), "/my-games");
  }
});

test("game chat follows confirmed membership, retries, blocking and lifecycle changes", async () => {
  await db.exec("reset role");
  const [owner, member, pending, outside] = Array.from({ length: 4 }, () => randomUUID());
  const gameId = "chat-" + randomUUID();
  await db.query("insert into auth.users (id) values ($1),($2),($3),($4)", [owner, member, pending, outside]);
  await db.query(`
    insert into sportmap.games (id,sport_id,venue_id,title_vi,title_en,starts_at,open_slots,level,fee_minor,status,host_user_id)
    values ($1,'badminton','sample-thao-dien','Chat test','Chat test',now()+interval '1 day',2,'all',0,'open',$2)
  `, [gameId, owner]);
  await asPlayer(member);
  assert.equal(await slot("sportmap_request_slot", [gameId,0]), "pending");
  assert.equal(await slot("sportmap_game_thread", [gameId]), null);
  assert.equal(await slot("sportmap_send_game_message", [gameId,"Chào nhóm",randomUUID()]), "unavailable");
  await asPlayer(pending);
  assert.equal(await slot("sportmap_request_slot", [gameId,0]), "pending");
  await asPlayer(owner);
  assert.equal(await slot("sportmap_decide_slot", [gameId,member,true,0]), "confirmed");
  assert.equal(await slot("sportmap_can_use_game_chat", [gameId]), true);
  const messageId = randomUUID();
  assert.equal(await slot("sportmap_send_game_message", [gameId,"Hẹn tại sân.\r\nMang vợt nhé.",messageId]), "saved");
  assert.equal(await slot("sportmap_send_game_message", [gameId,"Hẹn tại sân.\nMang vợt nhé.",messageId]), "saved");
  assert.equal(await slot("sportmap_send_game_message", [gameId,"Nội dung khác",messageId]), "invalid");
  await asPlayer(member);
  const thread = await slot("sportmap_game_thread", [gameId]);
  assert.equal(thread.messages.length,1);
  assert.equal(thread.messages[0].alias,"Chủ kèo");
  assert.equal(thread.messages[0].mine,false);
  assert.equal(await slot("sportmap_report_content",["game_message",thread.messages[0].id,"spam"]),"saved");
  assert.ok(!JSON.stringify(thread).includes(owner));
  for (const player of [pending,outside]) {
    await asPlayer(player);
    assert.equal(await slot("sportmap_game_thread", [gameId]),null);
    assert.equal(await slot("sportmap_send_game_message", [gameId,"Không được vào",randomUUID()]),"unavailable");
    assert.equal(await slot("sportmap_report_content",["game_message",thread.messages[0].id,"spam"]),"unavailable");
  }
  await asPlayer(member);
  assert.equal(await slot("sportmap_withdraw_slot", [gameId,0]),"withdrawn");
  assert.equal(await slot("sportmap_game_thread", [gameId]),null);
  assert.equal(await slot("sportmap_send_game_message", [gameId,"Đã rút",randomUUID()]),"unavailable");

  await db.exec("reset role");
  await asPlayer(member);
  assert.equal(await slot("sportmap_request_slot",[gameId,0]),"pending");
  await asPlayer(owner);
  assert.equal(await slot("sportmap_decide_slot",[gameId,member,true,0]),"confirmed");
  await db.exec("reset role");
  await db.query("insert into sportmap.player_profiles (user_id,city_id) values ($1,'ho-chi-minh-city'),($2,'ho-chi-minh-city')", [owner,member]);
  await db.query("insert into sportmap.player_invites (sender_id,recipient_id,sport_id,status) values ($1,$2,'badminton','blocked')", [owner,member]);
  await asPlayer(member);
  assert.deepEqual((await slot("sportmap_game_thread", [gameId])).messages,[]);
  await db.exec("reset role");
  const [{ start }] = (await db.query("select to_char((now() + interval '2 days') at time zone 'Asia/Ho_Chi_Minh', 'YYYY-MM-DD\"T\"HH24:MI') as start")).rows;
  await asPlayer(owner);
  assert.equal(await slot("sportmap_reschedule_game",[gameId,0,"sample-thao-dien",start]),"rescheduled");
  await asPlayer(member);
  assert.equal(await slot("sportmap_game_thread", [gameId]),null);
  assert.equal(await slot("sportmap_reconfirm_slot",[gameId,1]),"confirmed");
  await asPlayer(owner);
  assert.equal(await slot("sportmap_cancel_game",[gameId,"weather"]),"cancelled");
  for (const viewer of [owner, member]) {
    await asPlayer(viewer);
    assert.equal(await slot("sportmap_can_use_game_chat",[gameId]),false);
    assert.equal(await slot("sportmap_game_thread",[gameId]),null);
    assert.equal(await slot("sportmap_game_thread_page",[gameId,null]),null);
    assert.equal(await slot("sportmap_send_game_message",[gameId,"Đã hủy",randomUUID()]),"unavailable");
    const {rows} = await db.query("select * from public.sportmap_my_conversations()");
    assert.ok(rows.every(row => row.thread_id !== gameId));
  }
  await db.exec("reset role");
  await db.query("update sportmap.games set status = 'closed', cancellation_reason = null, starts_at = now() - interval '2 days' where id = $1", [gameId]);
  await asPlayer(owner);
  assert.equal((await slot("sportmap_game_thread",[gameId])).can_send,false);
  assert.equal(await slot("sportmap_send_game_message",[gameId,"Quá giờ gửi",randomUUID()]),"unavailable");
  await db.exec("reset role; update sportmap.countries set game_chat_enabled = false where code = 'VN'");
  await asPlayer(owner);
  assert.equal(await slot("sportmap_game_thread",[gameId]),null);
  await db.exec("reset role; update sportmap.countries set game_chat_enabled = true where code = 'VN'; set role sportmap_discovery_reader");
  await assert.rejects(db.query("select * from sportmap.game_messages"), /permission denied/);
  await db.exec("reset role; set role anon");
  await assert.rejects(db.query("select public.sportmap_game_thread($1)",[gameId]), /permission denied/);
});

test("reports keep evidence private, reject unrelated messages and deduplicate retries", async () => {
  await db.exec("reset role");
  const [author, recipient, outsider] = Array.from({ length: 3 }, () => randomUUID());
  await db.query("insert into auth.users (id) values ($1),($2),($3)", [author,recipient,outsider]);
  await db.query("insert into sportmap.player_profiles (user_id,city_id,visible) values ($1,'ho-chi-minh-city',true),($2,'ho-chi-minh-city',true)", [author,recipient]);
  const [{ id: invite }] = (await db.query("insert into sportmap.player_invites (sender_id,recipient_id,sport_id,status) values ($1,$2,'badminton','accepted') returning id", [author,recipient])).rows;
  await asPlayer(author);
  const requestId = randomUUID();
  assert.equal(await slot("sportmap_send_player_message",[invite,"Tin cần kiểm tra",requestId]),"saved");
  assert.equal(await slot("sportmap_send_player_message",[invite,"Tin cần kiểm tra",requestId]),"saved");
  assert.equal(await slot("sportmap_send_player_message",[invite,"Tin khác",requestId]),"invalid");
  const { messages } = await slot("sportmap_player_thread",[invite]);
  assert.equal(messages.length,1);
  const messageId = messages[0].id;
  assert.equal(await slot("sportmap_report_content",["direct_message",messageId,"spam"]),"unavailable");
  await asPlayer(outsider);
  assert.equal(await slot("sportmap_report_content",["direct_message",messageId,"spam"]),"unavailable");
  assert.equal(await slot("sportmap_report_content",["game","private-game","unsafe_location"]),"unavailable");
  assert.equal(await slot("sportmap_report_content",["game","draft-game","spam"]),"unavailable");
  await asPlayer(recipient);
  assert.equal(await slot("sportmap_report_content",["direct_message",messageId,"spam"]),"saved");
  assert.equal(await slot("sportmap_report_content",["direct_message",messageId,"fraud"]),"saved");
  assert.equal(await slot("sportmap_report_content",["game","sample-football","bad"]),"invalid");
  await assert.rejects(db.query("select * from sportmap.safety_reports"), /permission denied/);
  await db.exec("reset role");
  const reports = (await db.query("select reporter_id,reason,evidence from sportmap.safety_reports where reporter_id = $1",[recipient])).rows;
  assert.deepEqual(reports,[{reporter_id:recipient,reason:"spam",evidence:"Tin cần kiểm tra"}]);
  await db.exec("update sportmap.countries set safety_reports_enabled = false where code = 'VN'");
  await asPlayer(recipient);
  assert.equal(await slot("sportmap_report_content",["game","sample-football","spam"]),"unavailable");
  await db.exec("reset role; update sportmap.countries set safety_reports_enabled = true where code = 'VN'");
  await asPlayer(recipient);
  for (const id of ["sample-football","sample-badminton","sample-pickleball","sample-ha-noi"]) {
    assert.equal(await slot("sportmap_report_content",["game",id,"incorrect_details"]),"saved");
  }
  assert.equal(await slot("sportmap_report_content",["game","sample-da-nang","spam"]),"limited");
  assert.equal(await slot("sportmap_report_content",["game","sample-football","spam"]),"saved");
  await db.exec("reset role; set role sportmap_discovery_reader");
  await assert.rejects(db.query("select * from sportmap.safety_reports"),/permission denied/);
});

test("catalog filters before the result limit and matches literal accent-folded words", async () => {
  await db.exec("reset role");
  await db.exec(`
    insert into sportmap.venues(id,city_id,name,area,point,is_public)
    select 'catalog-fixture-'||n,'ho-chi-minh-city','AAA '||n,'Demo',point,true
    from sportmap.venues cross join generate_series(1,1001) n where id='sample-thao-dien';
    insert into sportmap.venues(id,city_id,name,area,point,is_public)
    select 'catalog-target','ho-chi-minh-city','Ỷ Lan %','Đức Nhuận',point,true
    from sportmap.venues where id='sample-thao-dien';
    set role sportmap_discovery_reader;
  `);
  const found = await execute(discoveryPlacesQuery("VN", ["y", "lan", "duc", "%"]));
  assert.deepEqual(found.map(place => place.id), ["venue:catalog-target"]);
  assert.equal((await execute(discoveryPlacesQuery("VN", ["aaa"]))).length, 8);
});

test("solo discovery returns only host-marked open team games accepting requests", async () => {
  await db.exec("reset role");
  const owner = randomUUID();
  await db.query("insert into auth.users (id) values ($1)", [owner]);
  await asPlayer(owner);
  const date = new Date(Date.now() + 2 * 86400000 + 7 * 3600000).toISOString().slice(0, 16);
  const create = (id, sport, venue, choices) => slot("sportmap_create_game", [
    id, sport, venue, date, 2, "all", JSON.stringify(choices),
  ]);
  const accepted = randomUUID();
  const ordinary = randomUUID();
  const closedToRequests = randomUUID();
  const choices = { "solo-recruitment": "open", position: "goalkeeper" };
  assert.equal(await create(accepted, "football", "sample-binh-thanh", choices), "created");
  assert.equal(await create(ordinary, "football", "sample-binh-thanh", {}), "created");
  assert.equal(await create(closedToRequests, "football", "sample-binh-thanh", choices), "created");
  assert.equal(await create(randomUUID(), "badminton", "sample-thao-dien", { "solo-recruitment": "open" }), "invalid");

  await db.exec("reset role");
  await db.query("update sportmap.games set host_user_id=null where id=$1", ["game-" + closedToRequests]);
  await db.exec("set role sportmap_discovery_reader");
  const matches = await execute(discoverGamesQuery(countryCode, { area: { mode: "bounds", bounds }, soloOnly: true }, new Date()));
  assert.deepEqual(matches.map(({ game }) => game.id), ["game-" + accepted]);
  assert.ok(matches[0].game.choices.some(choice => choice.id === "position"));
  assert.ok(matches[0].game.choices.some(choice => choice.id === "solo-recruitment"));
});
