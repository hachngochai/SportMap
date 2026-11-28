import assert from "node:assert/strict";
import { test } from "node:test";
import { randomUUID } from "node:crypto";
import postgres from "postgres";
import { initializeDatabase } from "./fixtures/db.mjs";
import { createAARealPostgres } from "./fixtures/aa-postgres-runtime.mjs";

test("G05/G06/G07/G09/G11/FB05/RN02: PostgreSQL serializes seats, guest transfer, teams, roster moves and pace limits", { timeout: 90000 }, async t => {
  const { engine, server } = await createAARealPostgres(t);
  await initializeDatabase(engine);
  const host = randomUUID(), first = randomUUID(), second = randomUUID();
  await engine.exec("update sportmap.countries set session_locations_enabled=true where code='VN'");
  await engine.query("insert into auth.users(id) values($1),($2),($3)", [host, first, second]);
  await engine.query("insert into sportmap.games(id,sport_id,venue_id,title_vi,title_en,host_user_id,starts_at,open_slots,level,fee_minor,status) values('qa-last','football','sample-binh-thanh','QA cuối','QA last',$1,now()+interval '1 day',1,'all',0,'open'),('qa-link','football','sample-binh-thanh','QA nhận','QA claim',$1,now()+interval '1 day',1,'all',0,'open')", [host]);
  const address = new URL("postgres://postgres@" + server.getServerConn() + "/postgres?sslmode=disable");
  address.password = "local-fixture-only";
  const left = postgres(address.href, { max: 1, fetch_types: false });
  const right = postgres(address.href, { max: 1, fetch_types: false });
  try {
    const as = (client, user, statement, args) => client.begin(async tx => {
      await tx.unsafe("set local role authenticated");
      await tx.unsafe("select set_config('request.jwt.claim.sub',$1,true)", [user]);
      return (await tx.unsafe("select " + statement + " as result", args))[0].result;
    });
    assert.equal(await as(left, first, "public.sportmap_request_slot_v2('qa-last',0,null)", []), "pending");
    assert.equal(await as(right, second, "public.sportmap_request_slot_v2('qa-last',0,null)", []), "pending");
    const approvals = await Promise.all([
      as(left, host, "public.sportmap_decide_slot('qa-last',$1,true,0)", [first]),
      as(right, host, "public.sportmap_decide_slot('qa-last',$1,true,0)", [second]),
    ]);
    assert.equal(approvals.filter(status => status === "confirmed").length, 1);
    assert.equal((await engine.query("select count(*)::int n from sportmap.participations where game_id='qa-last' and status='confirmed'")).rows[0].n, 1);
    assert.equal((await engine.query("select open_slots from sportmap.games where id='qa-last'")).rows[0].open_slots, 0);
    const [winner, other] = approvals[0] === "confirmed" ? [first, second] : [second, first];
    const view = "public.sportmap_game_view_context_v5('qa-last',false)->>'mySlot'";
    assert.equal(await as(left, winner, view, []), "confirmed");
    assert.notEqual(await as(right, other, view, []), "confirmed");
    await engine.exec("update sportmap.countries set session_locations_enabled=false where code='VN'");
    assert.equal(await as(left, winner, view, []), null);
    assert.equal(await as(left, winner, "(select status from public.sportmap_my_slots() where game_id='qa-last')", []), "confirmed");
    await engine.exec("update sportmap.countries set session_locations_enabled=true where code='VN'");
    const guest = randomUUID(), token = randomUUID();
    assert.equal(await as(left, host, "public.sportmap_reserve_guest_seat('qa-link',0,$1,'Khách QA',null)", [guest]), "saved");
    assert.equal(await as(left, host, "public.sportmap_link_guest_seat('qa-link',0,$1,$2)", [guest, token]), "saved");
    const claims = await Promise.all([
      as(left, first, "public.sportmap_claim_guest_seat('qa-link',$1)", [token]),
      as(right, second, "public.sportmap_claim_guest_seat('qa-link',$1)", [token]),
    ]);
    assert.deepEqual(claims.sort(), ["linked", "unavailable"]);
    assert.equal((await engine.query("select count(*)::int n from sportmap.participations where game_id='qa-link' and status='confirmed'")).rows[0].n, 1);
    assert.equal((await engine.query("select open_slots from sportmap.games where id='qa-link'")).rows[0].open_slots, 0);

    const burstUsers = Array.from({ length: 20 }, () => randomUUID());
    for (const user of burstUsers) await engine.query("insert into auth.users(id) values($1)", [user]);
    await engine.query("insert into sportmap.games(id,sport_id,venue_id,title_vi,title_en,host_user_id,starts_at,open_slots,level,fee_minor,status) values('qa-burst','football','sample-binh-thanh','QA 20 yêu cầu','QA burst',$1,now()+interval '1 day',1,'all',0,'open')", [host]);
    for (const user of burstUsers) assert.equal(await as(left, user, "public.sportmap_request_slot_v2('qa-burst',0,null)", []), "pending");
    const connections = burstUsers.map(() => postgres(address.href, { max: 1, fetch_types: false }));
    let burst;
    try {
      burst = await Promise.all(connections.map((client, index) =>
        as(client, host, "public.sportmap_decide_slot('qa-burst',$1,true,0)", [burstUsers[index]])));
    } finally {
      await Promise.all(connections.map(client => client.end({ timeout: 1 })));
    }
    assert.equal(burst.filter(status => status === "confirmed").length, 1);
    assert.equal((await engine.query("select open_slots from sportmap.games where id='qa-burst'")).rows[0].open_slots, 0);

    await engine.query(`insert into sportmap.games(id,sport_id,venue_id,title_vi,title_en,host_user_id,starts_at,
      open_slots,level,fee_minor,status,game_choices) values('qa-roster','football','sample-binh-thanh',
      'Chia đội QA','QA roster',$1,now()+interval '1 day',2,'all',0,'open','{"format":"5v5"}')`, [host]);
    await engine.exec("insert into sportmap.session_capacity values('qa-roster',2,1,false,sha256('qa-roster'))");
    for (const player of [first, second]) {
      assert.equal(await as(left, player, "public.sportmap_request_slot_v2('qa-roster',0,null)", []), "pending");
      assert.equal(await as(left, host, "public.sportmap_decide_slot('qa-roster',$1,true,0)", [player]), "confirmed");
    }
    const rosterRead = "public.sportmap_football_lineup('qa-roster')";
    const roster = await as(left, host, rosterRead, []);
    const picks = Object.fromEntries(roster.seats.map(seat => [seat.key, "reserve"]));
    assert.equal(await as(left, host, "public.sportmap_save_football_lineup('qa-roster',0,0,$1,$2::text::jsonb)",
      [randomUUID(), JSON.stringify(picks)]), "saved");
    const pending = await Promise.all([first, second].map(async player => {
      const view = await as(left, player, rosterRead, []);
      return { player, id: randomUUID(), seat: view.seats.find(seat => seat.self).key };
    }));
    for (const { id, seat } of pending) {
      assert.equal(await as(left, host, "public.sportmap_manage_football_side('qa-roster',0,$1,'offer',1,$2,'a')", [id, seat]), "offered");
    }
    const moveResult = await Promise.all(pending.map(({ player, id }, index) => as(index === 0 ? left : right,
      player, "public.sportmap_manage_football_side('qa-roster',0,$1,'accept')", [id])));
    assert.deepEqual(moveResult.sort(), ["accepted", "full"]);
    const afterMove = await as(left, host, rosterRead, []);
    assert.equal(afterMove.version, 2);
    assert.deepEqual(afterMove.seats.map(seat => seat.side).sort(), ["a", "reserve"]);
    assert.equal((await engine.query("select open_slots from sportmap.games where id='qa-roster'")).rows[0].open_slots, 0);

    const paceA = randomUUID(), paceB = randomUUID();
    const running = { version: 1, program: "long", goal: { kind: "groups", groups: [
      { id: paceA, label: "Nhóm chậm", quota: 1, pace: { fast: 400, slow: 450 }, minutes: 45, distance: null, lead: "" },
      { id: paceB, label: "Nhóm nhanh", quota: 2, pace: { fast: 320, slow: 360 }, minutes: 45, distance: null, lead: "" },
    ] }, route: { shape: "loop", gatherBefore: 10, finish: "", turnaround: "", landmark: "", link: null, regroup: "own-pace",
      regroupAt: "", leader: "", sweep: "", returnEarly: "" }, pace: null, workout: null, runWalk: false, welcome: false,
      surface: "unknown", elevation: null, water: "", parking: "", gear: "" };
    await engine.query("insert into sportmap.games(id,sport_id,venue_id,host_user_id,title_vi,title_en,starts_at,open_slots,level,fee_minor,status,sport_domain,brief) "
      + "select 'qa-pace-quota','running',venue_id,$1,'QA nhóm pace','QA pace group',now()+interval '1 day',3,'all',0,'open',$2::text::jsonb,$3::text::jsonb "
      + "from sportmap.venue_sports where sport_id='running' order by venue_id limit 1",
      [host, JSON.stringify({ version: 1, sportId: "running", disciplineId: "running", formatId: "road", requirement: "any",
        purpose: "social", metrics: {}, context: { session: "long", regroup: "groups" } }), JSON.stringify({ running })]);
    const requestGroup = "public.sportmap_set_activity_group('qa-pace-quota',0,$1,'request')";
    const decideGroup = "public.sportmap_decide_slot('qa-pace-quota',$1,true,0)";
    assert.equal(await as(left, first, requestGroup, [paceA]), "pending");
    assert.equal(await as(right, second, requestGroup, [paceA]), "pending");
    const groupDecisions = await Promise.all([as(left, host, decideGroup, [first]), as(right, host, decideGroup, [second])]);
    assert.deepEqual([...groupDecisions].sort(), ["activity_group_full", "confirmed"]);
    assert.equal((await engine.query("select open_slots from sportmap.games where id='qa-pace-quota'")).rows[0].open_slots, 2);
    const otherRunner = groupDecisions[0] === "confirmed" ? second : first;
    assert.equal(await as(right, otherRunner, "public.sportmap_set_activity_group('qa-pace-quota',0,$1,'move')", [paceB]), "activity_group_saved");
    assert.equal(await as(left, host, decideGroup, [otherRunner]), "confirmed");
    const [paceHolds] = (await engine.query("select count(distinct group_id)::int groups,count(*)::int choices "
      + "from sportmap.activity_group_selections where game_id='qa-pace-quota'")).rows;
    assert.deepEqual(paceHolds, { groups: 2, choices: 2 });
    assert.equal((await engine.query("select open_slots from sportmap.games where id='qa-pace-quota'")).rows[0].open_slots, 1);

    await engine.exec("update sportmap.countries set core_features_enabled=true,sport_groups_enabled=true where code='VN'");
    const teamsBySport = [
      { sport: "football", venues: ["sample-binh-thanh", "sample-venue-ha-noi", "sample-venue-da-nang"],
        terms: { venueId: "sample-binh-thanh", formatId: "7v7" } },
      { sport: "basketball", venues: Array(3).fill("sample-basketball"),
        terms: { venueId: "sample-basketball", formatId: "5v5",
          basketball: { court: "full", access: "public-shared", round: { kind: "minutes", value: 10 } } } },
    ];
    for (const { sport, venues, terms } of teamsBySport) {
      const groups = [randomUUID(), randomUUID(), randomUUID()];
      for (const [index, user] of [host, first, second].entries()) {
        assert.equal(await as(left, user, "public.sportmap_create_sport_group('VN',$1,'team',$2,$3,$4,1,'19:00',10,null)",
          [groups[index], "Đội QA " + sport + " " + index, venues[index], sport]), "saved");
      }
      const matches = [randomUUID(), randomUUID()];
      for (const [index, request] of matches.entries()) {
        const code = (await engine.query("select team_code from sportmap.sport_groups where id=$1", [groups[index + 1]])).rows[0].team_code;
        assert.equal(await as(left, host, `public.sportmap_propose_team_match_v2('VN',$1,$2,$3,$4,
          date_trunc('hour',now() at time zone 'Asia/Ho_Chi_Minh')+interval '1 day',$5::text::jsonb)`,
          [sport, request, groups[0], code, JSON.stringify({ ...terms, intensity: "friendly", duration: 60, fee: { cost: "free" } })]), "saved");
      }
      const accept = "public.sportmap_update_team_match_v2('VN',$1,$2,0,gen_random_uuid(),'accepted',null,null)";
      const agreed = await Promise.all([
        as(left, first, accept, [sport, matches[0]]),
        as(right, second, accept, [sport, matches[1]]),
      ]);
      assert.deepEqual(agreed.sort(), ["full", "saved"]);
      assert.equal((await engine.query("select count(*)::int n from sportmap.sport_team_invites where sender_group=$1 and status='accepted'", [groups[0]])).rows[0].n, 1);
    }

    const declaration = "public.sportmap_save_pickleball_rating('gender-doubles',$1,0,$2)";
    const edits = await Promise.all([
      as(left, first, declaration, [3200, randomUUID()]),
      as(right, first, declaration, [3400, randomUUID()]),
    ]);
    assert.deepEqual(edits.sort(), ["saved", "stale"]);
    const [rating] = (await engine.query("select version,value_milli from sportmap.pickleball_ratings where user_id=$1", [first])).rows;
    assert.equal(rating.version, 1);
    assert.ok([3200,3400].includes(rating.value_milli));

    await left.begin(async tx => {
      await tx.unsafe(`insert into sportmap.games(id,sport_id,venue_id,host_user_id,title_vi,title_en,starts_at,open_slots,level,fee_minor,status,sport_domain,brief)
        values('qa-fixed-pair','pickleball','sample-thao-dien',$1,'Đôi QA','QA doubles',now()+interval '1 day',2,'all',0,'open',
          '{"version":1,"sportId":"pickleball","disciplineId":"pickleball","formatId":"doubles","requirement":"any","metrics":{},"context":{}}',
          '{"pickleball":{"version":1,"mode":"fixed","courts":[""],"cover":"unknown","program":"match","equipment":"bring",
          "scoring":"host-rule-v1","changeEnds":"host-rule","partial":false,"acceptsNr":true,"ratingType":"gender-doubles","teamRule":null}}')`, [host]);
      await tx.unsafe("insert into sportmap.session_capacity values('qa-fixed-pair',2,2,false,sha256('qa'))");
    });
    const contact = randomUUID();
    await engine.query("insert into sportmap.player_invites(id,sender_id,recipient_id,sport_id,status) values($1,$2,$3,'pickleball','accepted')", [contact, first, second]);
    const approveFixedPair = async () => {
      assert.equal(await as(left, first, "public.sportmap_change_game_pair('qa-fixed-pair',0,'invite',$1)", [contact]), "invited");
      const [pair] = (await engine.query(`select id from sportmap.game_pair_requests where game_id='qa-fixed-pair' and status='invited'`)).rows;
      assert.equal(await as(right, second, "public.sportmap_change_game_pair('qa-fixed-pair',0,'accept',$1)", [pair.id]), "pending");
      assert.equal(await as(left, host, "public.sportmap_change_game_pair('qa-fixed-pair',0,'approve',$1)", [pair.id]), "approved");
      return pair.id;
    };
    const pair = await approveFixedPair();
    const release = "public.sportmap_release_pickleball_pair('qa-fixed-pair',0,$1)";
    assert.deepEqual(await Promise.all([
      as(left, first, release, [pair]),
      as(right, second, release, [pair]),
    ]), ["cancelled", "cancelled"]);
    assert.equal((await engine.query("select open_slots from sportmap.games where id='qa-fixed-pair'")).rows[0].open_slots, 2);
    assert.equal((await engine.query("select count(*)::int n from sportmap.user_notifications where dedup_key=$1", ["pair-released:" + pair])).rows[0].n, 2);

    await approveFixedPair();
    const { terms: currentTerms } = await as(left, host, "public.sportmap_session_terms('qa-fixed-pair')", []);
    const revisedTerms = { ...currentTerms, fee: { cost: "estimate", amount: 40000, unit: "person" } };
    assert.equal(await as(left, host, "public.sportmap_update_session_terms('qa-fixed-pair',0,$1,$2::text::jsonb,$3::text::jsonb)",
      [randomUUID(), JSON.stringify(currentTerms), JSON.stringify(revisedTerms)]), "rescheduled");
    const block = randomUUID();
    await engine.query(`insert into sportmap.player_invites(id,sender_id,recipient_id,sport_id,status)
      values($1,$2,$3,'badminton','pending')`, [block, host, second]);
    assert.equal(await as(right, second, "public.sportmap_answer_player_invite($1,'blocked')", [block]), "saved");
    const reconfirm = "public.sportmap_reconfirm_slot('qa-fixed-pair',1)";
    assert.deepEqual(await Promise.all([as(left, first, reconfirm, []), as(right, second, reconfirm, [])]), ["expired", "expired"]);
    assert.equal((await engine.query("select open_slots from sportmap.games where id='qa-fixed-pair'")).rows[0].open_slots, 2);
    assert.equal((await engine.query(`select count(*)::int n from sportmap.participations where game_id='qa-fixed-pair' and status='expired'`)).rows[0].n, 2);

    await engine.query("insert into sportmap.games(id,sport_id,venue_id,title_vi,title_en,host_user_id,starts_at,open_slots,level,fee_minor,status) "
      + "values('qa-cost-race','football','sample-binh-thanh','Chi phí QA','QA expenses',$1,now()-interval '1 hour',1,'all',0,'open')", [host]);
    await engine.query("insert into sportmap.participations(game_id,player_id,status) values('qa-cost-race',$1,'confirmed')", [first]);
    const expense = randomUUID(), initially = randomUUID();
    const terms = total => JSON.stringify({ label: "Chi phí chung QA", total, people: ["player:" + first] });
    const writeExpense = "public.sportmap_write_session_expense('qa-cost-race',$1,$2,$3,'save',$4::text::jsonb)";
    assert.equal(await as(left, host, writeExpense, [expense, initially, 0, terms(30000)]), "saved");
    const editA = [expense, randomUUID(), 1, terms(40000)];
    const editB = [expense, randomUUID(), 1, terms(45000)];
    const expenseDecisions = await Promise.all([as(left, host, writeExpense, editA), as(right, host, writeExpense, editB)]);
    assert.deepEqual([...expenseDecisions].sort(), ["saved", "stale"]);
    const committed = expenseDecisions[0] === "saved" ? editA : editB;
    assert.equal(await as(right, host, writeExpense, committed), "saved");
    assert.equal((await engine.query("select count(*)::int n from sportmap.session_expense_actions where expense_id=$1", [expense])).rows[0].n, 2);
    assert.equal((await engine.query("select count(*)::int n from sportmap.user_notifications where kind='session_expense_changed' "
      + "and target_path='/games/qa-cost-race/expenses'")).rows[0].n, 2);
  } finally {
    await Promise.all([left.end({ timeout: 1 }), right.end({ timeout: 1 })]);
  }
});
