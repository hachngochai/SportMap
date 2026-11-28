import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { readFile } from "node:fs/promises";
import { test } from "node:test";
import { groupCalendar, privateOccurrenceAttendees, readGroupCalendarForm } from "../src/modules/groups/calendar.ts";
import { initializeDatabase, newDatabase } from "./fixtures/db.mjs";

test("G12: calendar actions distinguish a move and an explicit cancellation", () => {
  const fields = { target_group: randomUUID(), target_occurrence: randomUUID(), request_id: randomUUID(),
    operation: "occurrence", expected_version: "0", expected_game_revision: "0", reason: " Sân bận " };
  const parse = values => {
    const form = new FormData();
    for (const [key, value] of Object.entries(values)) form.set(key, value);
    return readGroupCalendarForm(form);
  };
  assert.equal(parse(fields).success, false);
  assert.equal(parse({ ...fields, choice: "move" }).success, false);
  assert.equal(parse({ ...fields, choice: "move", new_local_start: "2027-02-29T12:00" }).success, false);
  const moved = parse({ ...fields, choice: "move", new_local_start: "2028-02-29T12:00" });
  assert.equal(moved.success, true);
  assert.equal(moved.data.expected_game_revision, 0);
  assert.equal(moved.data.reason, "Sân bận");
  assert.equal(parse({ ...fields, choice: "cancel" }).data.new_local_start, null);
});

test("G12/G13: upgrade a legacy group, keep exceptions, version RSVPs and notify confirmed players atomically", async t => {
  const db = newDatabase();
  t.after(() => db.close());
  await initializeDatabase(db, { through: "20261119004100_v5_session_expenses.sql" });
  await db.exec("update sportmap.countries set core_features_enabled=true,sport_groups_enabled=true,session_locations_enabled=true where code='VN'");
  const [host, coordinator, attendee, outsider] = Array.from({ length: 4 }, () => randomUUID());
  for (const id of [host, coordinator, attendee, outsider]) await db.query("insert into auth.users(id) values($1)", [id]);
  const group = randomUUID();
  const one = async (sql, args = []) => (await db.query(sql, args)).rows[0];
  const run = (actor, call, args = []) => db.transaction(async tx => {
    await tx.exec("set local role authenticated");
    await tx.query("select set_config('request.jwt.claim.sub',$1,true)", [actor]);
    return (await tx.query("select " + call + " as result", args)).rows[0].result;
  });
  const list = actor => run(actor, "public.sportmap_my_sport_groups('VN')");
  const groupAdmin = (actor, operation, item = null) =>
    run(actor, "public.sportmap_manage_sport_group('VN',$1,$2,$3)", [group, operation, item]);
  const calendar = async actor => {
    const result = await run(actor, "public.sportmap_group_calendar('VN',$1)", [group]);
    return result === null ? null : groupCalendar.parse(result);
  };
  const series = (actor, expected, request, start, days, time, end) =>
    run(actor, "public.sportmap_save_group_series('VN',$1,$2,$3,$4,$5,$6,$7)", [group, expected, request, start, days, time, end]);
  const change = (actor, event, expected, gameRevision, request, next, reason) =>
    run(actor, "public.sportmap_change_group_occurrence('VN',$1,$2,$3,$4,$5,$6,$7)", [group, event, expected, gameRevision, request, next, reason]);
  const rsvp = (actor, event, expected, gameRevision = null, attending = true) =>
    run(actor, "public.sportmap_rsvp_group_occurrence('VN',$1,$2,$3,$4)", [event, expected, gameRevision, attending]);
  const attendees = async (actor, event, targetGroup = group) =>
    privateOccurrenceAttendees.nullable().parse(await run(actor, "public.sportmap_private_occurrence_attendees('VN',$1,$2)", [targetGroup, event]));

  assert.equal(await run(host, "public.sportmap_create_sport_group('VN',$1,'regular','Nhóm lịch thử','sample-binh-thanh','football',1,'19:00',4,null)", [group]), "saved");
  const code = (await list(host))[0].joinCode;
  for (const [actor, alias] of [[coordinator, "Điều phối QA"], [attendee, "Người chơi QA"]]) {
    assert.equal(await run(actor, "public.sportmap_request_group_membership('VN',$1,$2)", [code, alias]), "saved");
    assert.equal(await groupAdmin(host, "approve", (await list(host))[0].members.find(item => item.alias === alias).id), "saved");
  }
  await db.query("update sportmap.sport_group_members set can_schedule=true where group_id=$1 and user_id=$2", [group, coordinator]);
  assert.equal(await groupAdmin(host, "generate"), "saved");
  const before = (await list(host))[0].occurrences;
  assert.ok(before.length >= 2);

  const migration = new URL("../../../supabase/migrations/20261119004200_v5_group_calendar.sql", import.meta.url);
  await db.exec(await readFile(migration, "utf8"));
  await db.exec(await readFile(new URL("../../../supabase/migrations/20261119006000_v5_private_occurrence_attendees.sql", import.meta.url), "utf8"));
  const initial = await calendar(host);
  assert.equal(initial.version, 0);
  assert.deepEqual(initial.events.map(event => event.id), before.map(event => event.id));
  assert.equal((await calendar(coordinator)).canEdit, true);
  assert.equal((await calendar(attendee)).canEdit, false);
  assert.equal(await calendar(outsider), null);
  const { end, far, days } = await one(`
    select ($1::date + 14)::text as "end", ($1::date + 19)::text far,
      array[extract(isodow from $1::date + 1)::int,extract(isodow from $1::date + 4)::int] days`, [initial.today]);
  const rule = randomUUID();
  assert.equal(await series(attendee, 0, rule, initial.today, days, "18:00", end), "unavailable");
  assert.equal(await series(coordinator, 0, rule, initial.today, [days[0], days[0]], "18:00", end), "invalid");
  assert.equal(await series(coordinator, 0, rule, initial.today, days, "18:00", end), "saved");
  assert.equal(await series(coordinator, 0, rule, initial.today, days.toReversed(), "18:00", end), "saved");
  assert.equal(await series(coordinator, 0, randomUUID(), initial.today, days, "18:30", end), "stale");
  const active = (await calendar(host)).events.filter(event => !event.cancelled);
  assert.ok(active.length >= 3);
  assert.ok(active.every(event => event.localTime === "18:00" && event.localDate <= end));
  const [published, cancelled, retained] = active;
  assert.deepEqual(await attendees(host, published.id), []);
  assert.equal(await rsvp(attendee, published.id, published.version), "saved");
  assert.equal(await rsvp(attendee, published.id, published.version), "saved");
  assert.equal(await rsvp(outsider, published.id, published.version), "unavailable");
  assert.deepEqual(await attendees(host, published.id), ["Người chơi QA"]);
  assert.equal(await attendees(host, published.id, randomUUID()), null);
  assert.equal(await attendees(coordinator, published.id), null);
  assert.equal(await attendees(attendee, published.id), null);
  assert.equal(await attendees(outsider, published.id), null);
  for (const role of ["anon", "sportmap_discovery_reader"]) {
    assert.equal((await one("select has_function_privilege($1,'public.sportmap_private_occurrence_attendees(text,uuid,uuid)','execute') as allowed", [role])).allowed, false);
  }
  assert.equal(await run(host, "public.sportmap_publish_group_occurrence('VN',$1)", [published.id]), "saved");
  assert.equal(await attendees(host, published.id), null);
  const game = "group-game-" + published.id;
  const movedRequest = randomUUID();
  const newStart = far + "T20:30";
  assert.equal(await change(coordinator, published.id, published.version, 0, movedRequest, retained.localDate + "T18:00", "Trùng giờ"), "conflict");
  assert.equal(await change(host, published.id, published.version, 0, movedRequest, newStart, "Đổi giờ sân"), "rescheduled");
  assert.equal(await change(host, published.id, published.version, 0, movedRequest, newStart, "Đổi giờ sân"), "rescheduled");
  assert.equal(await change(host, published.id, published.version, 0, randomUUID(), newStart, "Đổi giờ sân"), "stale");
  assert.equal(await rsvp(attendee, published.id, published.version, 0), "stale");
  const linked = (await list(attendee))[0].occurrences.find(event => event.id === published.id);
  assert.equal(linked.count, 1);
  assert.equal(linked.revision, 1);
  assert.equal(linked.editVersion, published.version + 1);
  assert.equal(linked.needsReconfirmation, true);
  assert.equal((await one("select count(*)::int n from sportmap.game_events e join sportmap.game_inbox i on i.event_id=e.id where e.kind='GameRescheduled' and e.game_id=$1 and i.recipient_id=$2", [game, attendee])).n, 1);
  assert.equal(await rsvp(attendee, published.id, linked.editVersion, 1), "saved");
  assert.equal((await list(attendee))[0].occurrences.find(event => event.id === published.id).mine, true);

  assert.equal(await rsvp(attendee, cancelled.id, cancelled.version), "saved");
  const cancelRequest = randomUUID();
  assert.equal(await change(coordinator, cancelled.id, cancelled.version, null, cancelRequest, null, "Nghỉ do sân đóng cửa"), "rescheduled");
  assert.equal(await change(coordinator, cancelled.id, cancelled.version, null, cancelRequest, null, "Nghỉ do sân đóng cửa"), "rescheduled");
  assert.equal(await rsvp(attendee, cancelled.id, cancelled.version), "stale");
  assert.equal(await attendees(host, cancelled.id), null);
  assert.equal(await run(attendee, "public.sportmap_set_group_rsvp('VN',$1,true)", [cancelled.id]), "stale");
  assert.equal((await one("select count(*)::int n from sportmap.user_notifications where recipient_id=$1 and kind='group_schedule_changed'", [attendee])).n, 1);
  assert.equal((await one("select count(*)::int n from sportmap.sport_group_rsvps where occurrence_id=$1", [cancelled.id])).n, 0);
  assert.equal(await series(host, 1, randomUUID(), initial.today, days, "19:30", end), "saved");
  const latest = (await calendar(host)).events;
  assert.equal(latest.find(event => event.id === published.id).localTime, "20:30");
  assert.equal(latest.find(event => event.id === cancelled.id).cancelled, true);
  assert.equal(latest.find(event => event.id === retained.id).localTime, "19:30");

  await db.query("delete from sportmap.sport_group_occurrences where id=$1", [retained.id]);
  const tick = () => db.transaction(async tx => {
    await tx.exec("set local role sportmap_jobs");
    await tx.exec("select public.sportmap_process_due_jobs()");
  });
  await db.query("update sportmap.sport_groups set calendar_refresh_after=now()-interval '1 minute' where id=$1", [group]);
  await tick();
  await tick();
  const afterJob = (await calendar(host)).events;
  assert.equal(afterJob.filter(event => event.localDate === cancelled.localDate).length, 1);
  assert.equal(afterJob.find(event => event.id === cancelled.id).cancelled, true);
  assert.equal(afterJob.filter(event => event.localDate === retained.localDate && event.localTime === "19:30").length, 1);
  assert.equal((await one("select count(*)::int n from sportmap.group_occurrence_schedule_history where occurrence_id=$1", [cancelled.id])).n, 1);

  await db.query("update sportmap.sport_group_members set can_schedule=false where group_id=$1 and user_id=$2", [group, coordinator]);
  assert.equal(await change(coordinator, cancelled.id, cancelled.version, null, cancelRequest, null, "Nghỉ do sân đóng cửa"), "unavailable");
  assert.equal(await groupAdmin(attendee, "leave"), "saved");
  assert.equal(await calendar(attendee), null);
  assert.equal((await one("select status from sportmap.participations where game_id=$1 and player_id=$2", [game, attendee])).status, "withdrawn");
  await db.exec(await readFile(new URL("../../../supabase/rollback/20261119006000_v5_private_occurrence_attendees.sql", import.meta.url), "utf8"));
  assert.equal((await one("select to_regprocedure('public.sportmap_private_occurrence_attendees(text,uuid,uuid)') as rpc")).rpc, null);
  assert.equal((await calendar(host)).events.find(event => event.id === cancelled.id).cancelled, true);
});
