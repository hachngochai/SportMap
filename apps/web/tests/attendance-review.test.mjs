import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { test } from "node:test";
import { initializeDatabase, newDatabase } from "./fixtures/db.mjs";
import { attendanceCaseQueue, attendanceCaseState } from "../src/modules/trust/attendance-review.ts";

test("G14/G15: attendance appeals and host absence are private, auditable and cannot penalize a player automatically", async t => {
  const db = newDatabase();
  t.after(() => db.close());
  await initializeDatabase(db);
  await db.exec("update sportmap.countries set session_locations_enabled=true,core_features_enabled=true,game_inbox_enabled=true where code='VN'");
  const [host, player, second, moderator, outsider] = Array.from({ length: 5 }, () => randomUUID());
  await db.query("insert into auth.users(id) values($1),($2),($3),($4),($5)", [host, player, second, moderator, outsider]);
  await db.query("insert into sportmap.moderators(user_id,country_code) values($1,'VN'),($2,'VN')", [moderator, host]);
  const as = (actor, name, ...args) => db.transaction(async tx => {
    await tx.exec("set local role authenticated");
    await tx.query("select set_config('request.jwt.claim.sub',$1,true)", [actor]);
    return (await tx.query("select public." + name + "(" + args.map((_, index) => "$" + (index + 1)).join(",") + ") as result", args)).rows[0].result;
  });
  const seed = async (id, days) => {
    await db.query(`insert into sportmap.games(id,sport_id,venue_id,title_vi,title_en,starts_at,open_slots,level,fee_minor,status,host_user_id)
      values($1,'badminton','sample-thao-dien','Buổi thử điểm danh QA','QA attendance',now()-make_interval(days=>$3),0,'all',0,'open',$2)`, [id, host, days]);
    await db.query("insert into sportmap.participations(game_id,player_id,status) values($1,$2,'confirmed'),($1,$3,'confirmed')", [id, player, second]);
  };
  const mark = (actor, game, target, atVenue) => as(actor, "sportmap_record_attendance", game, target, atVenue, "");
  const file = (actor, game, kind, request, note) => as(actor, "sportmap_file_attendance_case", game, request, kind, note);
  const review = (actor, id, decision, note) => as(actor, "sportmap_review_attendance_case", id, decision, note);
  const status = async (actor, game) => {
    const value = await as(actor, "sportmap_attendance_case_status", game);
    return value ? attendanceCaseState.parse(value) : null;
  };
  const trust = actor => as(actor, "sportmap_my_trust");
  const neutral = { attended: 0, absent: 0, score: null };

  const absentId = "qa-host-absence", disputeId = "qa-attendance-dispute", cancelledId = "qa-cancelled-trust";
  await seed(absentId, 1);
  await seed(disputeId, 2);
  await seed(cancelledId, 3);
  const absentCase = randomUUID(), appeal = randomUUID();
  const absentNote = "Tôi đợi ở cổng đúng giờ, chủ buổi không xuất hiện";
  assert.equal(await status(outsider, absentId), null);
  assert.equal(await status(host, absentId), null);
  assert.deepEqual(await status(player, absentId), { canReport: true, disputed: false, cases: [] });
  assert.equal(await file(outsider, absentId, "host-absent", absentCase, absentNote), "unavailable");
  assert.equal(await file(player, absentId, "host-absent", absentCase, "   "), "invalid");
  assert.equal(await file(player, absentId, "host-absent", absentCase, absentNote), "saved");
  assert.equal(await file(player, absentId, "host-absent", absentCase, absentNote), "saved");
  assert.equal(await file(player, absentId, "host-absent", randomUUID(), absentNote), "already_filed");
  assert.equal((await status(second, absentId)).cases.length, 0);
  assert.deepEqual(await trust(player), neutral);

  assert.equal(await as(host, "sportmap_complete_game", absentId), "saved");
  for (const actor of [player, second]) {
    assert.equal(await mark(host, absentId, actor, false), "saved");
    assert.equal(await mark(actor, absentId, actor, false), "saved");
  }
  assert.deepEqual(await trust(player), neutral);
  assert.equal((await trust(second)).absent, 1);
  assert.deepEqual(await as(host, "sportmap_attendance_case_queue"), []);
  assert.deepEqual(await as(outsider, "sportmap_attendance_case_queue"), []);
  const queue = attendanceCaseQueue.parse(await as(moderator, "sportmap_attendance_case_queue"));
  assert.equal(queue[0].note, absentNote);
  assert.ok(!JSON.stringify(queue).includes(player));
  const conclusion = "Đã đối chiếu thời gian và thông tin đổi giờ";
  assert.equal(await review(host, absentCase, "void", conclusion), "unavailable");
  assert.equal(await review(outsider, absentCase, "void", conclusion), "unavailable");
  assert.equal(await review(moderator, absentCase, "void", ""), "invalid");
  assert.equal(await review(moderator, absentCase, "void", conclusion), "saved");
  assert.equal(await review(moderator, absentCase, "void", conclusion), "saved");
  assert.equal(await review(moderator, absentCase, "dismissed", conclusion), "stale");
  assert.equal((await status(player, absentId)).cases[0].reviewNote, conclusion);
  assert.deepEqual(await trust(second), neutral);

  assert.equal(await as(host, "sportmap_complete_game", disputeId), "saved");
  assert.equal(await mark(host, disputeId, player, false), "saved");
  assert.equal(await mark(player, disputeId, player, true), "saved");
  assert.deepEqual(await trust(player), neutral);
  assert.equal(await file(player, disputeId, "disputed", appeal, "Tôi có mặt trong ca đã hẹn"), "saved");
  assert.equal(await mark(player, disputeId, player, false), "saved");
  assert.deepEqual(await trust(player), neutral);
  assert.equal(await review(moderator, appeal, "dismissed", "Hai bên đã xác nhận lại"), "saved");
  assert.deepEqual(await trust(player), { attended: 0, absent: 1, score: null });

  assert.equal(await as(host, "sportmap_complete_game", cancelledId), "saved");
  assert.equal(await mark(host, cancelledId, player, false), "saved");
  assert.equal(await mark(player, cancelledId, player, false), "saved");
  await db.query("update sportmap.games set status='cancelled',cancellation_reason='other' where id=$1", [cancelledId]);
  assert.equal((await trust(player)).absent, 1);
  assert.equal(await file(player, cancelledId, "host-absent", randomUUID(), absentNote), "unavailable");
  assert.equal((await db.query("select count(*)::int n from sportmap.user_notifications where recipient_id=$1 and kind='attendance_case_resolved'", [player])).rows[0].n, 2);
  await db.query("delete from auth.users where id=$1", [player]);
  assert.deepEqual((await db.query("select reporter_id,note,resolution from sportmap.attendance_cases where id=$1", [absentCase])).rows[0],
    { reporter_id: null, note: "", resolution: "void" });
});
