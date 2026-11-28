import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { test } from "node:test";
import { initializeDatabase, newDatabase } from "./fixtures/db.mjs";
import { operationsState } from "../src/modules/admin/operations.ts";
import { withRequestMetrics } from "../cloudflare-request-metrics.mjs";

test("G20/G25: only current admins see aggregate queues, email leases and a committed job run", async t => {
  const db = newDatabase();
  t.after(() => db.close());
  await initializeDatabase(db);
  await db.exec("update sportmap.countries set core_features_enabled=true,session_locations_enabled=true,sport_groups_enabled=true where code='VN'");
  const [admin, ordinary] = [randomUUID(), randomUUID()];
  await db.query("insert into auth.users(id) values($1),($2)", [admin, ordinary]);
  await db.query("insert into sportmap.administrators(user_id) values($1)", [admin]);
  await db.query("insert into sportmap.moderators(user_id,country_code) values($1,'VN')", [admin]);
  await db.query(`insert into sportmap.venue_proposals(id,submitted_by,kind,name,address,source_url,note,created_at)
    values($1,$2,'new','Tên sân chờ QA','Địa chỉ thử nghiệm','https://example.test/source','Ghi chú riêng cho kiểm duyệt',now()-interval '49 hours')`, [randomUUID(), ordinary]);
  await db.query(`insert into sportmap.session_email_outbox(recipient_id,game_id,revision,kind,source_key,status,attempts,next_attempt_at)
    values($1,'sample-badminton',0,'Reminder','qa-retry','pending',2,now()-interval '1 hour'),
      ($1,'sample-badminton',0,'Reminder','qa-failed','failed',6,now()-interval '1 hour')`, [ordinary]);
  const read = (actor, country = "VN") => db.transaction(async tx => {
    await tx.exec("set local role authenticated");
    await tx.query("select set_config('request.jwt.claim.sub',$1,true)", [actor]);
    return (await tx.query("select public.sportmap_admin_operations($1) as data", [country])).rows[0].data;
  });
  await assert.rejects(read(ordinary), /Admin access required/);
  assert.equal(await read(admin, "ZZ"), null);
  const before = operationsState.parse(await read(admin));
  assert.equal(before.canModerate, true);
  assert.deepEqual([before.venues.pending, before.venues.aged, before.venues.unassigned], [1, 1, 1]);
  assert.deepEqual([before.email.enabled, before.email.due, before.email.retrying, before.email.failed], [false, 1, 1, 1]);
  assert.equal(before.lastDueRun, null);
  const tick = (rollback = false) => db.transaction(async tx => {
    await tx.exec("set local role sportmap_jobs");
    await tx.exec("select public.sportmap_process_due_jobs()");
    if (rollback) throw new Error("Synthetic rollback");
  });
  await assert.rejects(tick(true), /Synthetic rollback/);
  assert.equal((await read(admin)).lastDueRun, null);
  await tick();
  const committed = operationsState.parse(await read(admin));
  assert.ok(committed.lastDueRun);
  assert.ok(!JSON.stringify(committed).includes(ordinary));
  assert.ok(!JSON.stringify(committed).includes("Ghi chú riêng"));
  await db.query("insert into sportmap.account_restrictions(user_id,reason) values($1,'QA quyền vừa thu hồi')", [admin]);
  await assert.rejects(read(admin), /Admin access required/);
});

test("G20: response telemetry uses a generated ID and never logs route IDs, query, headers or request bodies", async () => {
  const env = { SPORTMAP_REQUEST_METRICS_ENABLED: "true" };
  const entries = [];
  const log = entry => entries.push(JSON.parse(entry));
  const value = "private-asset-id";
  const request = new Request("https://example.test/games/" + value + "/handover?pin=PRIVATE", {
    method: "POST", body: "private-message", headers: { Authorization: "private-token" },
  });
  const original = () => new Response("service unavailable", { status: 503, headers: { "Cache-Control": "private, no-store" } });
  const timed = await withRequestMetrics(request, env, original, log);
  assert.equal(await timed.text(), "service unavailable");
  assert.equal(timed.status, 503);
  assert.equal(timed.headers.get("Cache-Control"), "private, no-store");
  assert.match(timed.headers.get("Server-Timing"), /^sportmap;dur=\d/);
  assert.equal(entries[0].id, timed.headers.get("X-SportMap-Request"));
  assert.equal(entries[0].route, "game-action");
  assert.deepEqual(Object.keys(entries[0]).sort(), ["durationMs", "event", "id", "route", "status"]);
  assert.doesNotMatch(JSON.stringify(entries), /private|PRIVATE|example/);
  const disabled = await withRequestMetrics(request, {}, original, log);
  assert.equal(disabled.headers.get("X-SportMap-Request"), null);
  await assert.rejects(withRequestMetrics(request, env, () => Promise.reject(new Error("private-error")), log), /private-error/);
  assert.equal(entries[1].status, 500);
  assert.doesNotMatch(JSON.stringify(entries[1]), /private-error/);
});
