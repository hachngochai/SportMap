import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { test } from "node:test";
import { PgDialect } from "drizzle-orm/pg-core";
import { initializeDatabase, newDatabase } from "./fixtures/db.mjs";
import { coverageQuery } from "../src/modules/map/coverage-query.ts";
import { coverageSchema } from "../src/modules/map/coverage.ts";
import { signInDestination } from "../src/modules/auth/destination.ts";

test("G04/G25: coverage counts region data, catalog and public activity separately and preserves genuine zeroes", async t => {
  const db = newDatabase();
  t.after(() => db.close());
  await initializeDatabase(db);
  await db.exec(`
    insert into sportmap.search_regions(id,country_code,kind,parent_id,label,catalog_version,source_url,geometry) values
      ('vn:province:coverage-hn','VN','province',null,'Tỉnh A QA','qa-coverage-v1','https://example.test/geography',
        extensions.st_multi(extensions.st_makeenvelope(105,20,106,22,4326))),
      ('vn:province:coverage-ct','VN','province',null,'Tỉnh B QA','qa-coverage-v1','https://example.test/geography',
        extensions.st_multi(extensions.st_makeenvelope(105,9,106,11,4326))),
      ('vn:commune:coverage-one','VN','commune','vn:province:coverage-hn','Xã QA','qa-coverage-v1','https://example.test/geography',
        extensions.st_multi(extensions.st_makeenvelope(105.1,20.1,105.2,20.2,4326))),
      ('vn:familiar:coverage-legacy','VN','familiar','vn:province:coverage-hn','Tên cũ QA','qa-coverage-v1','https://example.test/geography',
        extensions.st_multi(extensions.st_makeenvelope(105.1,20.1,105.2,20.2,4326)));
    update sportmap.cities set search_region_id='vn:province:coverage-hn' where id='ha-noi';
    update sportmap.cities set search_region_id='vn:province:coverage-ct' where id in ('can-tho','da-nang');
    insert into sportmap.venues(id,city_id,name,area,point,is_public) values
      ('coverage-real-id','ha-noi','Sân kiểm thử có nguồn','Khu QA',extensions.st_point(105.15,20.15,4326),true),
      ('coverage-unknown-id','ha-noi','Sân ghim ngoài ranh','Khu QA',extensions.st_point(106.5,20.15,4326),true),
      ('coverage-closed-id','ha-noi','Sân đóng cửa','Khu QA',extensions.st_point(105.15,20.16,4326),false);
    insert into sportmap.venue_sports(venue_id,sport_id) values
      ('coverage-real-id','football'),('coverage-real-id','tennis'),('coverage-unknown-id','football'),('coverage-closed-id','football');
  `);
  const evidence = randomUUID();
  await db.query(`insert into sportmap.venue_proposals(id,kind,venue_id,name,address,source_url,note,status)
    values($1,'new','coverage-real-id','Tên kiểm thử nguồn','Khu thể thao QA','https://example.test/source','Dữ liệu kiểm thử riêng','published')`, [evidence]);
  await db.query(`insert into sportmap.venue_editorial_sources(venue_id,source_url,licence,verified_at,proposal_id)
    values('coverage-real-id','https://example.test/source','permission',now(),$1)`, [evidence]);
  const host = randomUUID();
  await db.query("insert into auth.users(id) values($1)", [host]);
  await db.transaction(async tx => {
    await tx.exec(`insert into sportmap.venues(id,city_id,name,area,point,is_public,session_kind,session_game_id)
      values('coverage-meeting','can-tho','Điểm chỉ dùng cho buổi chạy','Cổng QA',extensions.st_point(105.7,10.1,4326),true,'meeting','coverage-run')`);
    await tx.query(`insert into sportmap.games(id,sport_id,venue_id,title_vi,title_en,starts_at,open_slots,level,fee_minor,status,host_user_id)
      values('coverage-football','football','coverage-real-id','Buổi QA','QA session',now()+interval '1 day',2,'all',0,'open',$1),
        ('coverage-private','football','coverage-closed-id','Buổi sân đóng QA','QA session',now()+interval '1 day',2,'all',0,'open',$1),
        ('coverage-full','tennis','coverage-real-id','Buổi đã đủ nhóm QA','QA session',now()+interval '1 day',0,'all',0,'open',$1),
        ('coverage-far','tennis','coverage-real-id','Buổi xa ngày QA','QA session',now()+interval '31 days',2,'all',0,'open',$1),
        ('coverage-run','running','coverage-meeting','Buổi chạy tại điểm QA','QA session',now()+interval '1 day',2,'all',0,'open',$1)`, [host]);
  });
  const read = (country = "VN") => db.transaction(async tx => {
    await tx.exec("set local role sportmap_discovery_reader");
    const query = new PgDialect().sqlToQuery(coverageQuery(country));
    const [row] = (await tx.query(query.sql, query.params)).rows;
    return coverageSchema.parse(row.coverage);
  });
  const report = await read();
  assert.deepEqual(report.administrative, { provinces: 2, communes: 1, familiar: 1, versions: ["qa-coverage-v1"] });
  assert.equal(report.sports.length, 9);
  assert.equal(report.unassignedVenues, 1);
  assert.equal(report.unassignedSessions, 0);
  const first = report.provinces.find(province => province.id === "vn:province:coverage-hn");
  assert.deepEqual([first.venues, first.sourced, first.sessions], [1, 1, 1]);
  assert.equal(first.cityId, "ha-noi");
  assert.deepEqual(first.sports.find(sport => sport.id === "tennis"), { id: "tennis", venues: 1, sourced: 1, sessions: 0 });
  const second = report.provinces.find(province => province.id === "vn:province:coverage-ct");
  assert.deepEqual([second.venues, second.sourced, second.sessions], [0, 0, 1]);
  assert.equal(second.cityId, null);
  assert.deepEqual(second.sports.find(sport => sport.id === "running"), { id: "running", venues: 0, sourced: 0, sessions: 1 });
  const encoded = JSON.stringify(report);
  for (const privateValue of [host, evidence, "https://example.test/source", "coverage-real-id", "coverage-run"]) {
    assert.doesNotMatch(encoded, new RegExp(privateValue));
  }
  assert.equal((await read("ZZ")).provinces.length, 0);
  assert.equal(signInDestination("/games/new?sport=swimming&city=vn-province-11"), "/games/new?sport=swimming&city=vn-province-11");
  assert.equal(signInDestination("/games/new?city=first&city=second"), "/my-games");
  assert.equal(signInDestination("/games/new?sport=swimming&venue=untrusted"), "/my-games");
});
