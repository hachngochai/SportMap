import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { test } from "node:test";
import { initializeDatabase, newDatabase } from "./fixtures/db.mjs";
import { groupHandover } from "../src/modules/groups/handover.ts";

test("G11/G12/G14: ownership needs consent, revokes old codes and changes who can commit the team", async t => {
  const db = newDatabase();
  t.after(() => db.close());
  await initializeDatabase(db);
  await db.exec("update sportmap.countries set core_features_enabled=true,sport_groups_enabled=true,session_locations_enabled=true where code='VN'");
  const [owner, member, observer] = Array.from({ length: 3 }, () => randomUUID());
  for (const actor of [owner, member, observer]) await db.query("insert into auth.users(id) values($1)", [actor]);
  const as = (actor, command, parameters = [], otp = false) => db.transaction(async tx => {
    await tx.exec("set local role authenticated");
    await tx.query("select set_config('request.jwt.claim.sub',$1,true)", [actor]);
    if (otp) await tx.exec("select set_config('request.jwt.claims',jsonb_build_object('iat',floor(extract(epoch from now()))::bigint,"
      + "'amr',jsonb_build_array(jsonb_build_object('method','otp','timestamp',floor(extract(epoch from now()))::bigint)))::text,true)");
    return (await tx.query("select " + command + " as result", parameters)).rows[0].result;
  });
  const list = actor => as(actor, "public.sportmap_my_sport_groups('VN')");
  const group = randomUUID(), closingGroup = randomUUID();
  const manage = (actor, action, target, key = null) =>
    as(actor, "public.sportmap_manage_sport_group('VN',$1,$2,$3)", [target, action, key]);
  const transfer = (actor, offer, action, target = null) =>
    as(actor, "public.sportmap_manage_group_handover('VN',$1,$2,$3,$4)", [group, offer, action, target]);
  const state = async actor => {
    const data = await as(actor, "public.sportmap_group_handover('VN',$1)", [group]);
    return data === null ? null : groupHandover.parse(data);
  };
  const admit = async (item, person, alias) => {
    const hostView = (await list(owner)).find(row => row.id === item);
    assert.equal(await as(person, "public.sportmap_request_group_membership('VN',$1,$2)", [hostView.joinCode, alias]), "saved");
    const updated = (await list(owner)).find(row => row.id === item);
    const key = updated.members.find(row => row.alias === alias).id;
    assert.equal(await manage(owner, "approve", item, key), "saved");
    return key;
  };
  for (const [id, kind, name] of [[group, "team", "Đội duy trì lịch QA"], [closingGroup, "regular", "Nhóm sẽ đóng QA"]]) {
    assert.equal(await as(owner, "public.sportmap_create_sport_group('VN',$1,$2,$3,'sample-binh-thanh','football',1,'19:00',4,null)",
      [id, kind, name]), "saved");
  }
  let memberKey = await admit(group, member, "Người nhận QA");
  await admit(group, observer, "Thành viên khác");
  await admit(closingGroup, observer, "Thành viên còn lại QA");
  assert.equal(await manage(owner, "generate", group), "saved");
  const initial = (await list(owner)).find(row => row.id === group);
  assert.ok(initial.occurrences.length > 0);

  const opponent = randomUUID(), match = randomUUID();
  assert.equal(await as(observer, "public.sportmap_create_sport_group('VN',$1,'team','Đội đối thủ QA','sample-venue-ha-noi','football',1,'19:00',4,null)", [opponent]), "saved");
  const away = (await list(observer)).find(row => row.id === opponent);
  const [{ start }] = (await db.query(`select to_char((now()+interval '2 days') at time zone 'Asia/Ho_Chi_Minh','YYYY-MM-DD"T"HH24:MI') as start`)).rows;
  const terms = JSON.stringify({ venueId: "sample-venue-ha-noi", formatId: "7v7", intensity: "friendly", duration: 60, fee: { cost: "free" } });
  const matchView = (actor, id) => as(actor, "public.sportmap_football_match('VN',$1)", [id]);
  const acceptMatch = (actor, id) => as(actor, "public.sportmap_update_football_match('VN',$1,0,$2,'accepted',null,null)", [id, randomUUID()]);
  const proposeMatch = (actor, id, from, teamCode) => as(actor, "public.sportmap_propose_football_match('VN',$1,$2,$3,$4,$5)",
    [id, from, teamCode, start, terms]);
  assert.equal(await proposeMatch(owner, match, group, away.teamCode), "saved");
  assert.equal((await matchView(observer, match)).canAccept, true);

  const removed = randomUUID(), offer = randomUUID(), expired = randomUUID();
  assert.equal(await transfer(member, removed, "offer", memberKey), "unavailable");
  assert.equal(await transfer(owner, removed, "offer", memberKey), "offered");
  assert.equal(await transfer(owner, offer, "offer", memberKey), "pending");
  assert.equal((await state(observer)).offer, null);
  assert.equal(await transfer(observer, removed, "accept"), "unavailable");
  assert.equal((await state(member)).offer.incoming, true);
  assert.equal(await manage(owner, "remove", group, memberKey), "saved");
  assert.equal(await state(member), null);
  memberKey = await admit(group, member, "Đã gia nhập lại QA");
  assert.equal(await transfer(member, removed, "accept"), "stale");

  assert.equal(await transfer(owner, expired, "offer", memberKey), "offered");
  await db.query("update sportmap.group_ownership_offers set offered_at=now()-interval '8 days',expires_at=now()-interval '1 day' where id=$1", [expired]);
  assert.equal(await transfer(member, expired, "accept"), "stale");
  assert.equal(await transfer(owner, offer, "offer", memberKey), "offered");
  assert.equal(await transfer(owner, offer, "offer", memberKey), "offered");
  assert.equal(await transfer(member, offer, "accept"), "saved");
  assert.equal(await transfer(member, offer, "accept"), "saved");
  const newOwner = (await list(member)).find(row => row.id === group);
  assert.equal(newOwner.mine, true);
  assert.notEqual(newOwner.joinCode, initial.joinCode);
  assert.notEqual(newOwner.teamCode, initial.teamCode);
  assert.deepEqual(newOwner.occurrences.map(event => event.id), initial.occurrences.map(event => event.id));
  assert.equal(await matchView(owner, match), null);
  const withdrawn = await matchView(observer, match);
  assert.equal(withdrawn.status, "withdrawn");
  assert.equal(withdrawn.canAccept, false);
  assert.equal(await acceptMatch(observer, match), "unavailable");
  assert.equal(await proposeMatch(observer, randomUUID(), opponent, initial.teamCode), "unavailable");
  const replacement = randomUUID();
  assert.equal(await proposeMatch(owner, replacement, group, away.teamCode), "unavailable");
  assert.equal(await proposeMatch(member, replacement, group, away.teamCode), "saved");
  assert.equal(await acceptMatch(member, replacement), "unavailable");
  assert.equal(await acceptMatch(observer, replacement), "saved");
  assert.equal((await matchView(member, replacement)).status, "accepted");
  const [{ proposer, accepted_by: acceptedBy }] = (await db.query(`select proposer,accepted_by from sportmap.football_match_revisions
    where invite_id=$1 and revision=0`, [replacement])).rows;
  assert.deepEqual({ proposer, acceptedBy }, { proposer: member, acceptedBy: observer });
  assert.equal(await manage(owner, "generate", group), "unavailable");
  assert.equal(await manage(owner, "leave", group), "saved");
  assert.equal((await list(owner)).some(row => row.id === group), false);
  assert.equal((await db.query("select count(*)::int n from sportmap.user_notifications where kind='group_ownership_accepted' and recipient_id=$1", [owner])).rows[0].n, 1);

  assert.equal(await as(owner, "public.sportmap_delete_my_account('DELETE')"), "reauth");
  assert.equal(await as(owner, "public.sportmap_delete_my_account('DELETE')", [], true), "deleted");
  assert.equal((await list(member)).find(row => row.id === group).mine, true);
  assert.equal((await list(observer)).some(row => row.id === closingGroup), false);
  const [closure] = (await db.query("select kind,target_path from sportmap.user_notifications where recipient_id=$1 and kind='group_owner_deleted'", [observer])).rows;
  assert.deepEqual(closure, { kind: "group_owner_deleted", target_path: "/groups" });
});
