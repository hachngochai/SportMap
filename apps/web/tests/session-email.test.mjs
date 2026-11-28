import { after, before, test } from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { createServer } from "node:http";
import { once } from "node:events";
import { initializeDatabase, newDatabase } from "./fixtures/db.mjs";
import { loadSessionEmailConfig, runSessionEmailBatch } from "../scripts/session-email.mjs";
import sessionEmailWorker from "../cloudflare-session-email-worker.mjs";

test("the scheduled email Worker stays disabled until its own binding and HTTPS relay are configured", async () => {
  const due = { cron: "* * * * *" };
  await sessionEmailWorker.scheduled(due, {});
  await sessionEmailWorker.scheduled({ cron: "*/5 * * * *" }, { SPORTMAP_SESSION_EMAIL_ENABLED: "true" });
  await assert.rejects(sessionEmailWorker.scheduled(due, { SPORTMAP_SESSION_EMAIL_ENABLED: "true" }), /configuration/);

  const env = {
    SPORTMAP_SESSION_EMAIL_ENABLED: "true",
    SPORTMAP_SESSION_EMAIL_RELAY: "https://relay.example.test/send",
    SPORTMAP_SESSION_EMAIL_TOKEN: "qa-local-only",
    SPORTMAP_SESSION_EMAIL_FROM: "session@example.test",
    APP_ORIGIN: "https://sportmap.example.test",
  };
  await assert.rejects(sessionEmailWorker.scheduled(due, { ...env, SPORTMAP_DB: { connectionString: "wrong-binding" } }), /dedicated job database/);
  await assert.rejects(sessionEmailWorker.scheduled(due, { ...env,
    SPORTMAP_JOB_DB: { connectionString: "unused" }, SPORTMAP_SESSION_EMAIL_RELAY: "http://127.0.0.1/send" }), /HTTPS/);
});

const db = newDatabase();
const owner = randomUUID();
const player = randomUUID();
const game = "qa-session-email";
const accepted = new Map();
const requests = [];
const server = createServer(async (request, response) => {
  const chunks = [];
  for await (const chunk of request) chunks.push(chunk);
  assert.equal(request.headers.authorization, "Bearer qa-local-only");
  const key = request.headers["idempotency-key"];
  const message = JSON.parse(Buffer.concat(chunks).toString());
  requests.push({ key, message });
  if (!accepted.has(key)) {
    accepted.set(key, message);
    response.writeHead(503).end();
  } else {
    response.writeHead(204).end();
  }
});
let config;

async function withActor(id, callback) {
  return db.transaction(async tx => {
    await tx.exec("set local role authenticated");
    await tx.query("select set_config('request.jwt.claim.sub',$1,true)", [id]);
    return callback(tx);
  });
}

async function jobs(strings, ...values) {
  const query = strings.reduce((text, part, index) => text + (index ? "$" + index : "") + part, "");
  return db.transaction(async tx => {
    await tx.exec("set local role sportmap_jobs");
    return (await tx.query(query, values)).rows;
  });
}

before(async () => {
  await initializeDatabase(db);
  await db.exec("update sportmap.countries set session_email_enabled=true where code='VN'");
  for (const [id, email] of [[owner, "host@example.test"], [player, "player@example.test"]]) {
    await db.query("insert into auth.users(id,email,email_confirmed_at) values($1,$2,now())", [id, email]);
  }
  await db.query("insert into sportmap.games(id,sport_id,venue_id,title_vi,title_en,starts_at,open_slots,level,fee_minor,status,host_user_id) values($1,'badminton','sample-thao-dien','Buổi thử thông báo','QA email',now()+interval '1 day',2,'all',0,'open',$2)", [game, owner]);
  const listening = once(server, "listening");
  server.listen(0, "127.0.0.1");
  await listening;
  config = loadSessionEmailConfig({ SPORTMAP_SESSION_EMAIL_ENABLED: "true",
    SPORTMAP_SESSION_EMAIL_RELAY: "http://127.0.0.1:" + server.address().port,
    SPORTMAP_SESSION_EMAIL_TOKEN: "qa-local-only", SPORTMAP_SESSION_EMAIL_FROM: "session@example.test",
    APP_ORIGIN: "https://sportmap.example.test" });
});
after(async () => {
  if (server.listening) await new Promise((resolve, reject) => server.close(error => error ? reject(error) : resolve()));
  await db.close();
});

test("G20: email is opt-in, rolls back with approval, retries with the same delivery key and honours revocation", async () => {
  const readPreference = tx => tx.query("select public.sportmap_session_email_preference() as enabled");
  const optIn = value => withActor(player, tx => tx.query("select public.sportmap_set_session_email_preference($1)", [value]));
  assert.equal((await withActor(player, readPreference)).rows[0].enabled, false);
  assert.equal(loadSessionEmailConfig({}), null);
  assert.throws(() => loadSessionEmailConfig({ SPORTMAP_SESSION_EMAIL_ENABLED: "true" }));
  await withActor(player, tx => tx.query("select public.sportmap_request_slot_v2($1,0,null)", [game]));
  await optIn(true);
  const approve = tx => tx.query("select public.sportmap_decide_slot($1,$2,true,0) as status", [game, player]);
  await assert.rejects(withActor(owner, async tx => {
    assert.equal((await approve(tx)).rows[0].status, "confirmed");
    throw new Error("Synthetic lost transaction");
  }), /Synthetic lost transaction/);
  assert.deepEqual(await runSessionEmailBatch(jobs, config), { sent: 0, retry: 0, failed: 0, discarded: 0, leaseExpired: 0 });
  assert.equal((await withActor(owner, approve)).rows[0].status, "confirmed");
  await assert.rejects(withActor(player, tx => tx.query("select public.sportmap_lease_session_email(1)")), /permission denied/);
  assert.equal((await runSessionEmailBatch(jobs, config)).retry, 1);
  assert.equal((await runSessionEmailBatch(jobs, config)).sent, 0);
  await db.exec("update sportmap.session_email_outbox set next_attempt_at=now()-interval '1 second' where status='pending'");
  assert.equal((await runSessionEmailBatch(jobs, config)).sent, 1);
  assert.equal(requests.length, 2);
  assert.equal(requests[0].key, requests[1].key);
  assert.equal(accepted.size, 1);
  assert.equal(requests[0].message.to, "player@example.test");
  assert.match(requests[0].message.text, /https:\/\/sportmap\.example\.test\/games\/qa-session-email/);
  assert.equal((await runSessionEmailBatch(jobs, config)).sent, 0);
  await db.query("update sportmap.games set schedule_revision=1 where id=$1", [game]);
  await optIn(false);
  assert.equal((await runSessionEmailBatch(jobs, config)).discarded, 1);
  assert.equal(requests.length, 2);
});

test("G20: expired offer stays in app history and is not sent", async () => {
  await withActor(player, tx => tx.query("select public.sportmap_set_session_email_preference(true)"));
  await db.query("update sportmap.participations set status='offered',offer_expires_at=now()-interval '1 minute' where game_id=$1 and player_id=$2", [game, player]);
  assert.equal((await runSessionEmailBatch(jobs, config)).discarded, 1);
  assert.equal(requests.length, 2);
  assert.equal((await db.query("select count(*)::int n from sportmap.game_events where kind='WaitlistOffered' and game_id=$1", [game])).rows[0].n, 1);
});
