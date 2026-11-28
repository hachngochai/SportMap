import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import { PgDialect } from "drizzle-orm/pg-core";
import { initializeDatabase, newDatabase } from "./fixtures/db.mjs";
import { resolveVenuePhoto } from "../src/modules/map/venue-media.ts";
import { filterPlaces, smartSearchGroups } from "../src/modules/map/places.ts";
import { discoveryPlacesQuery, discoverVenuesQuery } from "../src/modules/map/discovery-query.ts";
import { discoveryScope, readDiscoveryCursor, writeDiscoveryCursor } from "../src/modules/map/discovery-cursor.ts";
import { venueSuggestionsQuery } from "../src/modules/map/suggestion-query.ts";

const db = newDatabase();
const dialect = new PgDialect();
const execute = async (query) => {
  const { sql, params } = dialect.sqlToQuery(query);
  return (await db.query(sql, params)).rows;
};

before(async () => {
  await initializeDatabase(db);
  await db.exec(`
    insert into sportmap.venues(id, city_id, name, area, point, is_public)
    values
      ('sm-bida-q1', 'ho-chi-minh-city', 'CLB Bida Diamond', 'Phường Bến Nghé, Quận 1', extensions.st_setsrid(extensions.st_makepoint(106.700, 10.776), 4326), true),
      ('sm-pick-cg', 'ha-noi', 'Sân Pickleball Cầu Giấy Arena', 'Dịch Vọng, Cầu Giấy', extensions.st_setsrid(extensions.st_makepoint(105.792, 21.036), 4326), true),
      ('sm-svd-md', 'ha-noi', 'Sân vận động Mỹ Đình', 'Nam Từ Liêm', extensions.st_setsrid(extensions.st_makepoint(105.764, 21.020), 4326), true),
      ('sm-pool-hd', 'ha-noi', 'Bể bơi bốn mùa Hà Đông', 'Quang Trung, Hà Đông', extensions.st_setsrid(extensions.st_makepoint(105.778, 20.971), 4326), true);
    insert into sportmap.venue_sports(venue_id, sport_id) values
      ('sm-bida-q1', 'billiards'),
      ('sm-pick-cg', 'pickleball'),
      ('sm-svd-md', 'football'),
      ('sm-pool-hd', 'swimming');
    set role sportmap_discovery_reader;
  `);
});

after(() => db.close());

test("resolveVenuePhoto returns null src instead of stock photos when no real photo exists", () => {
  const missing = resolveVenuePhoto({ id: "v-no-photo", sportIds: ["badminton"] });
  assert.equal(missing.src, null);
  assert.equal(missing.isExactPhoto, false);
  assert.equal(missing.primarySport, "badminton");

  const stock = resolveVenuePhoto({ id: "v-stock", sportIds: ["football"], photoUrl: "/venues-media/football-1.webp" });
  assert.equal(stock.src, null);
  assert.equal(stock.isExactPhoto, false);

  const real = resolveVenuePhoto({
    id: "v-real",
    sportIds: ["pickleball"],
    photoUrl: "https://enxdriqjbrqqmcvlkqzn.supabase.co/storage/v1/object/public/venue-photos/vn-gm-123.webp",
  });
  assert.equal(real.isExactPhoto, true);
  assert.ok(real.src?.startsWith("https://"));
});

test("smartSearchGroups expands Vietnamese sports & district shorthand cleanly", () => {
  assert.deepEqual(smartSearchGroups("svd my dinh"), [["svd", "san van dong"], ["my"], ["dinh"]]);
  assert.deepEqual(smartSearchGroups("bida q1"), [["bida", "billiard", "bi a", "bi-a", "bi da"], ["q1", "quan 1"]]);
  assert.deepEqual(smartSearchGroups("ho boi ha dong"), [["ho boi", "be boi", "swimming"], ["ha"], ["dong"]]);
  assert.deepEqual(smartSearchGroups("pick cau giay"), [["pickleball", "pick"], ["cau"], ["giay"]]);
  assert.deepEqual(smartSearchGroups(["y", "lan", "duc", "%"]), [["y"], ["lan"], ["duc"], ["%"]]);
});

test("smart SQL search matches shorthand across name + area + city and ranks by relevance", async () => {
  const bida = await execute(venueSuggestionsQuery("VN", "bida q1"));
  assert.equal(bida[0]?.id, "sm-bida-q1");

  const svd = await execute(venueSuggestionsQuery("VN", "svd my dinh"));
  assert.equal(svd[0]?.id, "sm-svd-md");

  const pool = await execute(venueSuggestionsQuery("VN", "ho boi ha dong"));
  assert.equal(pool[0]?.id, "sm-pool-hd");

  const pick = await execute(venueSuggestionsQuery("VN", "pick cau giay"));
  assert.equal(pick[0]?.id, "sm-pick-cg");

  // discoverVenuesQuery also searches v.area and c.name_vi!
  const areaSearch = await execute(discoverVenuesQuery("VN", {
    area: { mode: "bounds", bounds: { west: 102, south: 8, east: 110, north: 24 } },
    query: "Dich Vong",
  }));
  assert.ok(areaSearch.some((r) => r.venue.id === "sm-pick-cg"));
});

test("scoped discoveryPlacesQuery strictly respects active radius and sport filter", async () => {
  const nearCauGiay = { mode: "radius", center: { lng: 105.79, lat: 21.03 }, radiusKm: 5 };
  // Searching "bida" inside 5km of Cầu Giấy (Hà Nội) MUST NOT return CLB Bida Diamond in HCM!
  const scopedBida = await execute(discoveryPlacesQuery("VN", ["bida"], false, { area: nearCauGiay }));
  assert.ok(!scopedBida.some((p) => p.id === "venue:sm-bida-q1"));

  // Searching "pickleball" inside 5km of Cầu Giấy returns sm-pick-cg with distanceKm <= 5
  const scopedPick = await execute(discoveryPlacesQuery("VN", ["pick"], false, { area: nearCauGiay, sportId: "pickleball" }));
  const hit = scopedPick.find((p) => p.id === "venue:sm-pick-cg");
  assert.ok(hit);
  assert.ok(typeof hit.distanceKm === "number" && hit.distanceKm <= 5);

  // Wrong sport filter excludes sm-pick-cg even inside radius!
  const wrongSport = await execute(discoveryPlacesQuery("VN", ["pick"], false, { area: nearCauGiay, sportId: "football" }));
  assert.ok(!wrongSport.some((p) => p.id === "venue:sm-pick-cg"));

  // Sample filterPlaces also understands shorthand
  const sampleHit = filterPlaces([
    { id: "venue:1", label: "Sân vận động Mỹ Đình · Nam Từ Liêm · Hà Nội", point: { lng: 105.764, lat: 21.02 } },
  ], "svd my dinh");
  assert.equal(sampleHit.length, 1);
});

test("discoverVenuesQuery with sortCenter sorts nearest venues first across full bounds and supports keyset cursors", async () => {
  const input = {
    area: { mode: "bounds", bounds: { west: 102, south: 8, east: 110, north: 24 } },
    sortCenter: { lng: 105.79, lat: 21.04 },
  };
  const rows = await execute(discoverVenuesQuery("VN", input));
  const ids = rows.map((r) => r.venue.id);
  const idxCauGiay = ids.indexOf("sm-pick-cg");
  const idxHcm = ids.indexOf("sm-bida-q1");
  assert.ok(idxCauGiay >= 0 && idxHcm >= 0 && idxCauGiay < idxHcm, "Cầu Giấy must appear before TP.HCM when sorted near Cầu Giấy");
  assert.ok(rows[idxCauGiay].distanceKm < 2);
  assert.ok(rows[idxHcm].distanceKm > 1000);

  const now = new Date();
  const scope = discoveryScope("venues", "VN", input, false);
  const token = writeDiscoveryCursor({
    kind: "venues",
    scope,
    anchor: now.toISOString(),
    id: rows[idxCauGiay].venue.id,
    sortName: rows[idxCauGiay].sortName,
    distanceKm: rows[idxCauGiay].distanceKm,
  });
  const parsed = readDiscoveryCursor(token, "venues", scope, "bounds", now, true);
  assert.equal(parsed.id, "sm-pick-cg");
});
