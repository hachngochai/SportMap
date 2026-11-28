import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { test } from "node:test";
import { initializeDatabase, newDatabase } from "./fixtures/db.mjs";
import { presetAssessment, sessionGamePreset } from "../src/modules/games/session-presets.ts";
import { groupPublication } from "../src/modules/groups/publication.ts";

test("G12/G13: opening a group occurrence converts its RSVP once and shares seats with public registration", async t => {
  const db = newDatabase();
  t.after(() => db.close());
  await initializeDatabase(db);
  await db.exec("update sportmap.countries set core_features_enabled=true,sport_groups_enabled=true,session_locations_enabled=true where code='VN'; update sportmap.aa_capability set ready=true,profile_policy=true,search_ready=true");
  const [host, member, visitor] = [randomUUID(), randomUUID(), randomUUID()];
  for (const id of [host, member, visitor]) await db.query("insert into auth.users(id) values($1)", [id]);
  const groupId = randomUUID();
  const run = (actor, call, parameters = []) => db.transaction(async tx => {
    await tx.exec("set local role authenticated");
    await tx.query("select set_config('request.jwt.claim.sub',$1,true)", [actor]);
    return (await tx.query("select " + call + " as result", parameters)).rows[0].result;
  });
  const list = who => run(who, "public.sportmap_my_sport_groups('VN')");
  const manage = (who, operation, item = null) => run(who, "public.sportmap_manage_sport_group('VN',$1,$2,$3)", [groupId, operation, item]);
  assert.equal(await run(host, "public.sportmap_create_sport_group('VN',$1,'regular','QA Nhóm Riêng','sample-binh-thanh','football',1,'19:00',2,null)", [groupId]), "saved");
  const [group] = await list(host);
  assert.equal(await run(member, "public.sportmap_request_group_membership('VN',$1,'Khách nội bộ')", [group.joinCode]), "saved");
  const memberKey = (await list(host))[0].members.find(item => item.alias === "Khách nội bộ").id;
  assert.equal(await manage(host, "approve", memberKey), "saved");
  assert.equal(await manage(host, "generate"), "saved");
  const event = (await list(host))[0].occurrences[0];
  assert.equal(await run(member, "public.sportmap_set_group_rsvp('VN',$1,true)", [event.id]), "saved");
  assert.equal(await run(member, "public.sportmap_publish_group_occurrence('VN',$1)", [event.id]), "unavailable");
  assert.equal(await run(host, "public.sportmap_publish_group_occurrence('VN',$1)", [event.id]), "unavailable");
  const preview = groupPublication.parse(await run(host, "public.sportmap_group_publication('VN',$1)", [event.id]));
  assert.equal(preview.reserved, 1);
  assert.equal(await run(member, "public.sportmap_group_publication('VN',$1)", [event.id]), null);
  const request = randomUUID();
  const domain = presetAssessment("football", sessionGamePreset("football", "recruit"));
  const values = [request, "VN", event.id, preview.version, null, false, "football",
    JSON.stringify(preview.location), preview.startsAt, 2, "all", "{}", "", "{}", null,
    JSON.stringify(domain), null, null, '{"participantLimit":2,"simultaneous":2,"hostPlays":false}', "[]", "recruit", 1, "Buổi nhóm QA"];
  const publish = (actor, input = values) => run(actor, "public.sportmap_publish_group_session(" +
    input.map((_, index) => "$" + (index + 1)).join(",") + ")", input);
  assert.equal(await publish(member), "forbidden");
  const quotaWithoutConsent = values.with(16, 1).with(17, 1);
  assert.equal(await publish(host, quotaWithoutConsent), "group_entries_need_review");
  assert.equal((await list(host))[0].occurrences[0].count, 1);
  assert.equal(await publish(host, values.with(3, preview.version + 1)), "stale_group_occurrence");
  assert.equal(await publish(host), "created");
  assert.equal(await publish(host), "created");
  assert.equal(await publish(host, values.with(0, randomUUID())), "stale_group_occurrence");
  assert.equal(await run(host, "public.sportmap_publish_group_occurrence('VN',$1)", [event.id]), "saved");
  const linked = (await list(member))[0].occurrences[0];
  const gameId = "game-" + request;
  assert.equal(linked.gameId, gameId);
  assert.equal(linked.typed, true);
  assert.equal(linked.count, 1);
  assert.equal(linked.mine, false);
  assert.equal(linked.needsReconfirmation, true);
  assert.equal((await db.query("select count(*)::int n from sportmap.sport_group_rsvps where occurrence_id=$1", [event.id])).rows[0].n, 0);
  assert.equal(await run(member, "public.sportmap_set_group_rsvp('VN',$1,true)", [event.id]), "stale");
  assert.equal(await run(member, "public.sportmap_set_group_rsvp_v2('VN',$1,true,0)", [event.id]), "unavailable");
  assert.equal(await run(member, "public.sportmap_reconfirm_slot($1,0)", [gameId]), "confirmed");
  assert.equal(await run(visitor, "public.sportmap_request_slot_v2($1,0,null)", [gameId]), "pending");
  assert.equal(await run(host, "public.sportmap_decide_slot($1,$2,true,0)", [gameId, visitor]), "confirmed");
  assert.equal(await run(host, "public.sportmap_set_group_rsvp_v2('VN',$1,true,0)", [event.id]), "unavailable");
  assert.equal(await run(member, "public.sportmap_set_group_rsvp_v2('VN',$1,false,1)", [event.id]), "stale");
  assert.equal(await manage(member, "leave"), "saved");
  assert.deepEqual(await list(member), []);
  assert.equal((await db.query("select open_slots from sportmap.games where id=$1", [gameId])).rows[0].open_slots, 1);
  assert.equal((await db.query("select status from sportmap.participations where game_id=$1 and player_id=$2", [gameId, visitor])).rows[0].status, "confirmed");
  assert.equal(await manage(host, "cancel_occurrence", event.id), "saved");
  assert.equal(await manage(host, "generate"), "saved");
  assert.equal((await list(host))[0].occurrences[0].cancelled, true);
  assert.equal((await db.query("select status from sportmap.games where id=$1", [gameId])).rows[0].status, "cancelled");
});


test("groups require consent and approval, reserve independent seats and confirm matches through representatives", async t => {
  const db = newDatabase();
  t.after(() => db.close());
  await initializeDatabase(db);
  const [host, opponent, member, outsider] = Array.from({ length: 4 }, () => randomUUID());
  await db.query("insert into auth.users(id) select id from unnest($1::uuid[]) id", [[host, opponent, member, outsider]]);
  const { rows: [venue] } = await db.query(`
    select v.id, v.city_id from sportmap.venues v join sportmap.venue_sports vs on vs.venue_id = v.id
    where v.is_public and vs.sport_id = 'football' order by v.id limit 1
  `);
  const call = async (actor, expression, params = []) => {
    await db.query("select set_config('request.jwt.claim.sub', $1, false)", [actor ?? ""]);
    await db.exec("set role " + (actor ? "authenticated" : "anon"));
    try {
      return (await db.query("select " + expression + " as value", params)).rows[0].value;
    } finally {
      await db.exec("reset role");
    }
  };
  const list = actor => call(actor, "public.sportmap_my_sport_groups('VN')");
  const create = (actor, id, kind, name, intent = null) => call(actor,
    "public.sportmap_create_sport_group('VN',$1,$2,$3,$4,'football',1,'19:00',2,$5)", [id, kind, name, venue.id, intent]);
  const manage = (actor, id, op, item = null) => call(actor, "public.sportmap_manage_sport_group('VN',$1,$2,$3)", [id, op, item]);
  const join = (actor, code, name) => call(actor, "public.sportmap_request_group_membership('VN',$1,$2)", [code, name]);
  const attend = (actor, id, wants = true) => call(actor, "public.sportmap_set_group_rsvp('VN',$1,$2)", [id, wants]);
  const before = (await db.query("select count(*) from sportmap.participations")).rows[0].count;
  const groupId = randomUUID(), otherId = randomUUID(), sourceId = randomUUID();

  await assert.rejects(list(null), /permission denied/);
  assert.equal(await create(host, groupId, "team", "Đội Chủ Nhà"), "invalid");
  await db.exec("update sportmap.countries set core_features_enabled = true, sport_groups_enabled = true where code = 'VN'");
  await db.query(`
    insert into sportmap.play_intents(id,host_id,sport_id,city_id,description,preferred_time,purpose)
    values ($1,$2,'football',$3,'Tìm đội đá giao hữu','weekend','opponent')
  `, [sourceId, host, venue.city_id]);
  await db.query("insert into sportmap.intent_interests(intent_id,user_id) values ($1,$2)", [sourceId, member]);
  assert.equal(await create(outsider, randomUUID(), "team", "Sai quyền", sourceId), "unavailable");
  assert.equal(await create(host, randomUUID(), "club", "Sai loại", sourceId), "unavailable");
  assert.equal(await create(host, groupId, "team", "Đội Chủ Nhà", sourceId), "saved");
  assert.equal(await create(host, groupId, "team", "Đội Chủ Nhà", sourceId), "saved");
  assert.equal(await create(host, randomUUID(), "team", "Tạo trùng", sourceId), "unavailable");
  assert.deepEqual(await list(member), []);
  assert.equal(await create(opponent, otherId, "team", "Đội Khách"), "saved");

  const [ownerGroup] = await list(host);
  const [awayGroup] = await list(opponent);
  assert.ok(ownerGroup.joinCode && awayGroup.teamCode);
  assert.equal(await manage(member, groupId, "generate"), "unavailable");
  assert.equal(await manage(host, groupId, "generate"), "saved");
  assert.equal(await manage(host, groupId, "generate"), "saved");
  const [{ occurrences }] = await list(host);
  assert.equal(occurrences.length, 4);
  assert.equal(Date.parse(occurrences[1].startsAt) - Date.parse(occurrences[0].startsAt), 7 * 86_400_000);
  const occurrence = occurrences[0].id;
  assert.equal(await attend(member, occurrence), "unavailable");
  assert.equal(await attend(member, occurrence, false), "unavailable");
  assert.equal(await join(member, ownerGroup.teamCode, "Thành viên"), "unavailable");
  assert.equal(await join(member, ownerGroup.joinCode, "Thành viên"), "saved");
  assert.equal(await join(outsider, ownerGroup.joinCode, "Bạn chơi"), "saved");
  const [pending] = await list(member);
  assert.equal(pending.venue, null);
  assert.equal(pending.time, null);
  assert.equal(pending.occurrences, null);
  assert.equal(pending.joinCode, null);
  const [{ members }] = await list(host);
  const first = members.find(item => item.alias === "Thành viên").id;
  const second = members.find(item => item.alias === "Bạn chơi").id;
  assert.equal(await manage(member, groupId, "approve", first), "unavailable");
  assert.equal(await manage(host, groupId, "approve", first), "saved");
  assert.equal(await manage(host, groupId, "approve", second), "saved");
  assert.equal((await list(member))[0].occurrences.length, 4);
  assert.equal(await attend(host, occurrence), "saved");
  assert.equal(await attend(member, occurrence), "saved");
  assert.equal(await attend(member, occurrence), "saved");
  assert.equal(await attend(outsider, occurrence), "full");
  assert.equal(await manage(host, groupId, "remove", first), "saved");
  assert.equal(await attend(outsider, occurrence), "saved");
  assert.equal(await manage(host, groupId, "cancel_occurrence", occurrence), "saved");
  assert.equal(await manage(host, groupId, "generate"), "saved");
  assert.equal(await attend(outsider, occurrence), "unavailable");
  assert.deepEqual((await list(host))[0].occurrences[0], { ...occurrences[0], cancelled: true });
  assert.equal(await manage(host, groupId, "rotate"), "saved");
  assert.equal(await join(member, ownerGroup.joinCode, "Thành viên"), "unavailable");

  const invite = randomUUID();
  const send = (actor, team) => call(actor, `
    public.sportmap_send_team_invite('VN',$1,$2,$3,
      date_trunc('minute', now() at time zone 'Asia/Ho_Chi_Minh') + interval '1 day')
  `, [invite, team, awayGroup.teamCode]);
  const answer = (actor, status) => call(actor, "public.sportmap_answer_team_invite('VN',$1,$2)", [invite, status]);
  assert.equal(await send(outsider, groupId), "unavailable");
  assert.equal(await send(host, groupId), "saved");
  assert.equal(await send(host, groupId), "saved");
  assert.equal((await list(opponent))[0].teamInvites[0].incoming, true);
  assert.equal((await list(outsider))[0].teamInvites, null);
  assert.equal(await answer(host, "accepted"), "unavailable");
  assert.equal(await answer(outsider, "accepted"), "unavailable");
  assert.equal(await answer(opponent, "accepted"), "saved");
  assert.equal((await list(host))[0].teamInvites[0].status, "accepted");
  assert.equal(await answer(host, "cancelled"), "saved");
  assert.equal((await list(opponent))[0].teamInvites[0].status, "cancelled");
  assert.equal((await db.query("select count(*) from sportmap.participations")).rows[0].count, before);

  assert.equal(await call(outsider, "public.sportmap_update_group_profile('VN',$1,'Giới thiệu')", [groupId]), "unavailable");
  assert.equal(await call(host, "public.sportmap_update_group_profile('VN',$1,'Đá sân nhỏ cuối tuần')", [groupId]), "saved");
  assert.equal((await call(outsider, "public.sportmap_group_profile('VN',$1)", [groupId])).introduction, "Đá sân nhỏ cuối tuần");
  const delegate = (actor, allowed) => call(actor, "public.sportmap_set_group_schedule_role('VN',$1,$2,$3)", [groupId, second, allowed]);
  assert.equal(await delegate(outsider, true), "unavailable");
  assert.equal(await delegate(host, true), "saved");
  assert.deepEqual(await call(outsider, "public.sportmap_group_schedule_roles('VN')"), [groupId]);
  assert.equal(await manage(outsider, groupId, "generate"), "saved");
  assert.equal(await manage(outsider, groupId, "rotate"), "unavailable");
  assert.equal(await delegate(host, false), "saved");
  assert.equal(await manage(outsider, groupId, "generate"), "unavailable");

  const { rows: [currentGroup] } = await db.query("select join_code from sportmap.sport_groups where id = $1", [groupId]);
  assert.equal(await join(member, currentGroup.join_code, "Thành viên"), "saved");
  const [newMember] = (await list(host))[0].members.filter(item => item.alias === "Thành viên");
  assert.equal(await manage(host, groupId, "approve", newMember.id), "saved");
  await db.exec("update sportmap.countries set group_photos_enabled = true, safety_reports_enabled = true where code = 'VN'");
  await db.query("insert into sportmap.moderators(user_id,country_code) values ($1,'VN')", [opponent]);
  const begin = (requestId, subjects) => db.query(
    "select public.sportmap_group_photo_begin($1,$2,$3,repeat('f',64),$4,true) as photo", [host, groupId, requestId, subjects],
  ).then(r => r.rows[0].photo);
  const key = randomUUID();
  assert.equal((await begin(key, [newMember.id, newMember.id])).state, "unavailable");
  const reserved = await begin(key, [newMember.id]);
  assert.equal(reserved.state, "pending");
  assert.deepEqual(await begin(key, [newMember.id]), reserved);
  assert.equal((await begin(key, [])).state, "conflict");
  await db.query("select public.sportmap_group_photo_activate($1,$2,$3)", [host, groupId, reserved.id]);
  const summary = actor => call(actor, "public.sportmap_group_photo_summary($1)", [groupId]);
  const { version } = await summary(host);
  const review = (actor, decision) => call(actor, "public.sportmap_review_group_photo($1,$2)", [version, decision]);
  const consent = (actor, approve) => call(actor, "public.sportmap_consent_group_photo($1,$2,$3)", [groupId, version, approve]);
  assert.equal(await summary(outsider), null);
  assert.equal((await summary(member)).needsConsent, true);
  assert.equal(await review(opponent, "approve"), "unavailable");
  assert.equal(await consent(outsider, true), "unavailable");
  assert.equal(await consent(member, true), "saved");
  assert.equal(await review(outsider, "approve"), "unavailable");
  assert.equal(await review(opponent, "approve"), "saved");
  assert.equal((await summary(outsider)).visible, true);
  await assert.rejects(call(outsider, "public.sportmap_group_photo_current($1,$2,$3)", [outsider, groupId, version]), /permission denied/);
  assert.equal(await call(outsider, "public.sportmap_report_group_photo($1,$2,'sensitive_image')", [groupId, version]), "saved");
  assert.equal(await summary(outsider), null);
  assert.equal((await call(opponent, "(select to_jsonb(q) from public.sportmap_group_photo_queue() q)")).reason, "sensitive_image");
  assert.equal(await review(opponent, "dismiss"), "saved");
  assert.equal((await summary(outsider)).visible, true);
  assert.equal(await consent(member, false), "saved");
  assert.equal(await summary(outsider), null);
  const replacement = await begin(randomUUID(), [newMember.id]);
  await db.query("select public.sportmap_group_photo_activate($1,$2,$3)", [host, groupId, replacement.id]);
  assert.ok(await summary(member));
  await db.query("insert into sportmap.player_profiles(user_id,city_id,visible) values ($1,$2,true)", [member, venue.city_id]);
  await db.query("update sportmap.player_profiles set visible = false where user_id = $1", [member]);
  assert.equal(await summary(member), null);

  await db.exec("update sportmap.countries set sport_groups_enabled = false where code = 'VN'");
  assert.deepEqual(await list(host), []);
  assert.equal(await manage(host, groupId, "generate"), "unavailable");
});
