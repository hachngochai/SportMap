import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { test } from "node:test";
import { initializeDatabase, newDatabase } from "./fixtures/db.mjs";
import { expenseSheet, readExpenseForm } from "../src/modules/games/expenses/contract.ts";

test("G16: secure integer expense form, distinct beneficiaries and explicit dispute notes", () => {
  const form = new FormData();
  for (const [key, value] of Object.entries({ target_game: "qa-expense", item_id: randomUUID(), request_id: randomUUID(),
    expected_version: "0", operation: "save", label: "Nước uống", total: "100003" })) form.set(key, value);
  const person = "player:" + randomUUID();
  form.append("people", person);
  assert.deepEqual(readExpenseForm(form).payload, { label: "Nước uống", total: 100003, people: [person] });
  form.append("people", person);
  assert.equal(readExpenseForm(form), null);
  form.set("people", person);
  form.set("total", "10.5");
  assert.equal(readExpenseForm(form), null);
  form.set("operation", "respond");
  form.set("reaction", "disputed");
  form.set("note", "");
  assert.equal(readExpenseForm(form), null);
  form.set("note", "Kiểm lại phần nước");
  assert.deepEqual(readExpenseForm(form).payload, { reaction: "disputed", note: "Kiểm lại phần nước" });
});

test("G16/G19: expense audit, private shares, lost response retry, revision and external receipts", async t => {
  const db = newDatabase();
  t.after(() => db.close());
  await initializeDatabase(db);
  await db.exec("update sportmap.countries set session_locations_enabled=true,core_features_enabled=true where code='VN'");
  const [host, first, second, outsider] = Array.from({ length: 4 }, () => randomUUID());
  for (const id of [host, first, second, outsider]) await db.query("insert into auth.users(id) values($1)", [id]);
  const id = "qa-expense";
  await db.query("insert into sportmap.games(id,sport_id,venue_id,host_user_id,title_vi,title_en,starts_at,open_slots,level,fee_minor,status,brief) "
    + "values($1,'football','sample-binh-thanh',$2,'Chia phí QA','QA expense',now()+interval '1 hour',1,'all',0,'open',"
    + "'{\"cost\":\"estimate\",\"amount\":50000,\"unit\":\"person\"}')", [id, host]);
  await db.query("insert into sportmap.participations(game_id,player_id,status) values($1,$2,'confirmed'),($1,$3,'confirmed')",
    [id, first, second]);
  const guestSeat = randomUUID();
  const selectAs = async (tx, actor, name, args) => {
    await tx.exec("set local role authenticated");
    await tx.query("select set_config('request.jwt.claim.sub',$1,true)", [actor]);
    const parameters = args.map((_, index) => "$" + (index + 1)).join(",");
    return (await tx.query("select public." + name + "(" + parameters + ") value", args)).rows[0].value;
  };
  const rpc = (actor, name, ...args) => db.transaction(tx => selectAs(tx, actor, name, args));
  const item = randomUUID();
  const personA = "player:" + first, personB = "player:" + second, guest = "guest:" + guestSeat;
  const draft = { label: "Nước và sân", total: 100003, people: [personA, personB, guest] };
  const parameters = (version, operation, payload, key = randomUUID()) => [id, item, key, version, operation, JSON.stringify(payload)];
  const write = (actor, version, operation, payload, key) => rpc(actor, "sportmap_write_session_expense", ...parameters(version, operation, payload, key));
  const sheet = actor => rpc(actor, "sportmap_session_expenses", id);
  assert.equal(await sheet(host), null);
  assert.equal(await write(host, 0, "save", draft), "unavailable");
  assert.equal(await rpc(host, "sportmap_reserve_guest_seat", id, 0, guestSeat, "Khách Mai", null), "saved");
  await db.query("update sportmap.games set starts_at=now()-interval '20 minutes' where id=$1", [id]);
  assert.equal(await sheet(outsider), null);
  assert.equal(await write(first, 0, "save", draft), "unavailable");
  assert.equal(await write(host, 0, "save", { ...draft, people: [personA, "player:" + outsider] }), "invalid");

  const request = randomUUID();
  await assert.rejects(db.transaction(async tx => {
    assert.equal(await selectAs(tx, host, "sportmap_write_session_expense", parameters(0, "save", draft, request)), "saved");
    throw new Error("Synthetic failure before commit");
  }), /Synthetic failure before commit/);
  assert.equal(expenseSheet.parse(await sheet(host)).items.length, 0);
  assert.equal((await db.query("select count(*)::int n from sportmap.user_notifications where kind='session_expense_changed'")).rows[0].n, 0);
  assert.equal(await write(host, 0, "save", draft, request), "saved");
  assert.equal(await write(host, 0, "save", draft, request), "saved");
  assert.equal(await write(host, 0, "save", { ...draft, total: 300 }, request), "invalid");
  assert.equal(await write(host, 0, "save", draft), "stale");

  const organizers = expenseSheet.parse(await sheet(host));
  assert.equal(organizers.items.length, 1);
  assert.equal(organizers.items[0].shares.reduce((sum, row) => sum + row.amount, 0), 100003);
  assert.equal(organizers.items[0].shares.find(share => share.key === guest).label, "Khách Mai · khách");
  const onePlayer = expenseSheet.parse(await sheet(first));
  assert.equal(onePlayer.host, false);
  assert.deepEqual(onePlayer.people, []);
  assert.equal(onePlayer.items[0].total, null);
  assert.equal(onePlayer.items[0].shares.length, 1);
  assert.equal(onePlayer.items[0].shares[0].key, null);
  assert.ok(!JSON.stringify(onePlayer).includes(second));
  assert.ok(!JSON.stringify(onePlayer).includes("Khách Mai"));
  const previousShare = onePlayer.items[0].shares[0].amount;
  assert.equal(await write(first, 1, "external", { person: personA, amount: 1 }), "unavailable");
  assert.equal(await write(host, 1, "external", { person: personA, amount: 40000 }), "invalid");

  const external = randomUUID();
  assert.equal(await write(host, 1, "external", { person: personA, amount: 20000 }, external), "saved");
  assert.equal(await write(host, 1, "external", { person: personA, amount: 20000 }, external), "saved");
  assert.equal(await write(first, 1, "respond", { reaction: "disputed", note: "Xin kiểm tra phần nước" }), "stale");
  assert.equal(await write(first, 2, "respond", { reaction: "disputed", note: "Xin kiểm tra phần nước" }), "saved");
  assert.equal(expenseSheet.parse(await sheet(second)).items[0].shares[0].reaction, null);
  assert.equal(expenseSheet.parse(await sheet(host)).items[0].shares.find(share => share.key === personA).reaction, "disputed");
  assert.equal(await write(host, 3, "save", { ...draft, people: [guest] }), "has_recording");
  assert.equal(await write(host, 3, "save", { ...draft, total: 45000 }), "saved");

  const newTerms = expenseSheet.parse(await sheet(first)).items[0];
  assert.equal(newTerms.shares[0].recorded, 20000);
  assert.equal(newTerms.shares[0].amount, 15000);
  assert.equal(newTerms.shares[0].reaction, null);
  assert.equal(newTerms.history[0].amount, previousShare);
  assert.equal(await write(first, 4, "respond", { reaction: "accepted", note: "" }), "saved");
  assert.equal(await write(host, 5, "void", { reason: "Đã đối chiếu với nhóm" }), "saved");
  assert.equal(expenseSheet.parse(await sheet(first)).items[0].voidReason, "Đã đối chiếu với nhóm");
  assert.equal(await write(first, 6, "respond", { reaction: "accepted", note: "" }), "unavailable");
  const [audit] = (await db.query("select count(*)::int actions from sportmap.session_expense_actions where expense_id=$1", [item])).rows;
  assert.equal(audit.actions, 6);
  assert.equal((await db.query("select brief->>'amount' expected from sportmap.games where id=$1", [id])).rows[0].expected, "50000");
  await db.query("insert into sportmap.player_invites(id,sender_id,recipient_id,sport_id,status) values($1,$2,$3,'football','blocked')",
    [randomUUID(), host, first]);
  assert.equal(await sheet(first), null);
});
