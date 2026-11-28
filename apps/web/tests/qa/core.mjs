import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { load, database, actorSession, rpc, sdk, saveManifest, delay, safeFailure, privateJson } from "./lib.mjs";

export async function runCore() {
  const state = await load();
  const { config, manifest } = state;
  if (manifest.results.length) {
    manifest.attempts ??= [];
    manifest.attempts.push({ at: new Date().toISOString(), results: manifest.results });
    manifest.results = [];
  }
  const db = database(config);
  const actors = new Map();
  const exercised = new Set();
  async function actor(index) {
    if (!actors.has(index)) actors.set(index, await actorSession(state, index));
    exercised.add(index);
    return actors.get(index);
  }
  async function check(name, fn, localOnly = false) {
    if (localOnly && config.target !== "local") {
      manifest.results.push({ name, environment: config.target, status: "BLOCKED", reason: "Deep/destructive scenario reserved for isolated local backend." });
      await saveManifest(state);
      return;
    }
    const started = Date.now();
    try {
      await fn();
      manifest.results.push({ name, environment: config.target, status: "PASS", elapsedMs: Date.now() - started });
      console.log("PASS " + name);
    } catch (error) {
      manifest.results.push({ name, environment: config.target, status: error.code === "QA_BLOCKED" ? "BLOCKED" : "FAIL", elapsedMs: Date.now() - started, error: safeFailure(error) });
      console.log((error.code === "QA_BLOCKED" ? "BLOCKED " : "FAIL ") + name + ": " + safeFailure(error).message);
      if (error.code === "QA_BLOCKED") process.exitCode ??= 2; else process.exitCode = 1;
    }
    manifest.counts.authenticatedActors = actors.size;
    manifest.counts.exercisedActors = exercised.size;
    await saveManifest(state);
  }
  const localStart = hours => new Date(Date.now() + (hours + 7) * 3600000).toISOString().slice(0, 16);
  async function create(ownerIndex = 70, slots = 4) {
    const owner = await actor(ownerIndex);
    const requestId = randomUUID();
    const game = { id: "game-" + requestId, host: owner.actor.uuid, initialSlots: slots, kind: "core" };
    manifest.games.push(game);
    await saveManifest(state);
    const input = {
      request_id: requestId, target_sport_id: "badminton", target_venue_id: manifest.catalog.venue,
      local_start: localStart(8), slots, game_level: "intermediate", game_choices: {},
      game_description: "Kèo QA " + manifest.runId,
    };
    assert.equal(await rpc(owner, "sportmap_create_game", input), "created");
    return { ...game, owner, input };
  }
  const slot = (a, name, game, extra = {}) => rpc(a, name, { target_game_id: game.id, expected_revision: 0, ...extra });
  async function confirm(game, playerIndex) {
    const player = await actor(playerIndex);
    assert.equal(await slot(player, "sportmap_request_slot", game), "pending");
    assert.equal(await slot(game.owner, "sportmap_decide_slot", game, { target_player_id: player.actor.uuid, approve: true }), "confirmed");
    return player;
  }
  async function invariant(game) {
    const [row] = await db.query(`select g.open_slots::int,
      (select count(*)::int from sportmap.participations p where p.game_id=g.id
        and p.status in ('confirmed','offered','needs_reconfirmation')) as held
      from sportmap.games g where id=$1`, [game.id], { readOnly: true });
    assert.ok(row.open_slots >= 0);
    assert.equal(row.open_slots + row.held, game.initialSlots);
  }
  try {
    await check("100 distinct Auth identities each execute an owned preference mutation", async () => {
      assert.equal(new Set(manifest.actors.map(a => a.uuid)).size, 100);
      for (let index = 0; index < 100; index++) {
        const a = await actor(index);
        const user = await a.client.auth.getUser();
        assert.equal(user.data.user?.id, manifest.actors[index].uuid);
        assert.equal(await rpc(a, "sportmap_save_notification_preferences", { reminders_enabled: false, messages_enabled: false }), "saved");
        const preferences = await rpc(a, "sportmap_my_notification_preferences");
        assert.equal(preferences.reminders, false);
        assert.equal(preferences.messages, false);
        if (config.target === "hosted") await delay(1100);
      }
    });
    await check("Auth refresh preserves identity and updates the real session", async () => {
      const a = await actor(1);
      const refreshed = await a.client.auth.refreshSession();
      assert.equal(refreshed.error, null);
      assert.equal(refreshed.data.user.id, a.actor.uuid);
      assert.ok(refreshed.data.session.access_token);
      a.session = refreshed.data.session;
      await privateJson(a.sessionPath, a.session);
    });
    await check("Uninvited synthetic email cannot create an account through OTP", async () => {
      const result = await sdk(config).auth.signInWithOtp({
        email: "unregistered-" + manifest.runId + "@sportmap.test",
        options: { shouldCreateUser: false },
      });
      assert.ok(result.error);
    }, true);
    await check("User cannot read private tables or call operator functions directly", async () => {
      const a = await actor(3);
      for (const table of ["player_profiles", "ready_radar", "game_messages", "safety_reports"]) {
        const result = await a.client.schema("sportmap").from(table).select("*").limit(1);
        assert.ok(result.error, "Private schema access must fail.");
      }
      const jobs = await a.client.rpc("sportmap_process_due_jobs");
      assert.ok(jobs.error, "Regular user must not run jobs.");
    });
    await check("Create validates slots, venue, level and contact text", async () => {
      const owner = await actor(70);
      const valid = (await create()).input;
      for (const patch of [{ slots: 0 }, { target_venue_id: "unknown-qa-venue" }, { game_level: "elite" }]) {
        assert.equal(await rpc(owner, "sportmap_create_game", { ...valid, ...patch, request_id: randomUUID() }), "invalid");
      }
      assert.equal(await rpc(owner, "sportmap_create_game", { ...valid, request_id: randomUUID(), game_description: "Nhắn qua qa@example.test" }), "invalid_description");
    });
    await check("Create idempotency key cannot duplicate a game or transfer ownership", async () => {
      const game = await create();
      assert.equal(await rpc(game.owner, "sportmap_create_game", game.input), "created");
      assert.equal(await rpc(await actor(71), "sportmap_create_game", game.input), "invalid");
      const [row] = await db.query("select count(*)::int as count from sportmap.games where id=$1", [game.id], { readOnly: true });
      assert.equal(row.count, 1);
    });
    await check("Pending requests do not reserve seats and outsider approval fails", async () => {
      const game = await create(71, 1);
      const player = await actor(65);
      assert.equal(await slot(player, "sportmap_request_slot", game), "pending");
      assert.equal(await slot(player, "sportmap_request_slot", game), "pending");
      assert.equal(await slot(await actor(3), "sportmap_decide_slot", game, { target_player_id: player.actor.uuid, approve: true }), "forbidden");
      const [row] = await db.query("select open_slots from sportmap.games where id=$1", [game.id], { readOnly: true });
      assert.equal(row.open_slots, 1);
      await invariant(game);
    });
    for (const count of [2, 10]) {
      await check(count + " concurrent actors compete for the last slot without overbooking", async () => {
        const game = await create(79, 1);
        const candidates = await Promise.all(Array.from({ length: count }, (_, i) => actor(64 + i)));
        await Promise.all(candidates.map(a => slot(a, "sportmap_request_slot", game)));
        const decisions = await Promise.all(candidates.map(a => slot(game.owner, "sportmap_decide_slot", game, { target_player_id: a.actor.uuid, approve: true })));
        assert.equal(decisions.filter(value => value === "confirmed").length, 1);
        assert.ok(decisions.every(value => value === "confirmed" || value === "full"));
        await invariant(game);
      }, true);
    }
    await check("Duplicate withdrawal releases a confirmed slot once", async () => {
      const game = await create(73, 1);
      const player = await confirm(game, 65);
      const results = await Promise.all([slot(player, "sportmap_withdraw_slot", game), slot(player, "sportmap_withdraw_slot", game)]);
      assert.deepEqual(results, ["withdrawn", "withdrawn"]);
      await invariant(game);
    }, true);
    await check("Waitlist offer holds once and duplicate claim keeps capacity consistent", async () => {
      const game = await create(74, 1);
      const original = await confirm(game, 65);
      const waiting = await actor(66);
      assert.equal(await slot(waiting, "sportmap_request_slot", game), "waitlisted");
      assert.equal(await slot(waiting, "sportmap_request_slot", game), "waitlisted");
      assert.equal(await slot(original, "sportmap_withdraw_slot", game), "withdrawn");
      await invariant(game);
      assert.equal(await slot(waiting, "sportmap_claim_waitlist", game), "confirmed");
      assert.equal(await slot(waiting, "sportmap_claim_waitlist", game), "confirmed");
      await invariant(game);
    }, true);
    await check("Reschedule rejects old forms and chat reopens only after reconfirmation", async () => {
      const game = await create(75, 2);
      const player = await confirm(game, 65);
      assert.equal(await rpc(game.owner, "sportmap_reschedule_game", {
        target_game_id: game.id, expected_revision: 0, target_venue_id: manifest.catalog.venue, local_start: localStart(12),
      }), "rescheduled");
      assert.equal(await slot(await actor(66), "sportmap_request_slot", game), "stale");
      assert.equal(await rpc(player, "sportmap_can_use_game_chat", { target_game_id: game.id }), false);
      assert.equal(await rpc(player, "sportmap_reconfirm_slot", { target_game_id: game.id, expected_revision: 1 }), "confirmed");
      assert.equal(await rpc(player, "sportmap_reconfirm_slot", { target_game_id: game.id, expected_revision: 1 }), "confirmed");
      assert.equal(await rpc(player, "sportmap_can_use_game_chat", { target_game_id: game.id }), true);
      await invariant(game);
    }, true);
    await check("Cancel denies outsiders and closes later requests", async () => {
      const game = await create(76, 2);
      assert.equal(await rpc(await actor(3), "sportmap_cancel_game", { target_game_id: game.id, reason: "weather" }), "forbidden");
      assert.equal(await rpc(game.owner, "sportmap_cancel_game", { target_game_id: game.id, reason: "weather" }), "cancelled");
      assert.equal(await rpc(game.owner, "sportmap_cancel_game", { target_game_id: game.id, reason: "weather" }), "cancelled");
      assert.equal(await slot(await actor(65), "sportmap_request_slot", game), "unavailable");
    });
    await check("Group chat denies pending/outsider actors and revokes withdrawn users", async () => {
      const game = await create(77, 2);
      const player = await actor(65);
      const args = { target_game_id: game.id, before_message: null };
      assert.equal(await rpc(player, "sportmap_game_thread_page", args), null);
      await slot(player, "sportmap_request_slot", game);
      assert.equal(await rpc(player, "sportmap_game_thread_page", args), null);
      await slot(game.owner, "sportmap_decide_slot", game, { target_player_id: player.actor.uuid, approve: true });
      assert.ok(await rpc(player, "sportmap_game_thread_page", args));
      await slot(player, "sportmap_withdraw_slot", game);
      assert.equal(await rpc(player, "sportmap_game_thread_page", args), null);
      assert.equal(await rpc(player, "sportmap_send_game_message", { target_game_id: game.id, message_text: "Sau khi rút", client_request_id: randomUUID() }), "unavailable");
    });
    await check("Chat history pages contain 110 unique messages with bounded, disjoint cursors", async () => {
      const owner = await actor(0);
      const target = manifest.games.find(g => g.kind === "history").id;
      let before = null;
      const ids = [];
      do {
        const result = await rpc(owner, "sportmap_game_thread_page", { target_game_id: target, before_message: before });
        assert.ok(result);
        assert.ok(result.page.messages.length <= 50);
        ids.push(...result.page.messages.map(m => m.id));
        before = result.page.older;
      } while (before);
      assert.equal(ids.length, 110);
      assert.equal(new Set(ids).size, 110);
    });
    await check("Duplicate chat request inserts once and rejects oversized content", async () => {
      const game = await create(78);
      const id = randomUUID();
      const input = { target_game_id: game.id, message_text: "<script>QA</script>", client_request_id: id };
      assert.equal(await rpc(game.owner, "sportmap_send_game_message", input), "saved");
      assert.equal(await rpc(game.owner, "sportmap_send_game_message", input), "saved");
      assert.equal(await rpc(game.owner, "sportmap_send_game_message", { ...input, client_request_id: randomUUID(), message_text: "x".repeat(501) }), "invalid");
      const [row] = await db.query("select count(*)::int as count from sportmap.game_messages where sender_id=$1 and request_id=$2", [game.owner.actor.uuid, id], { readOnly: true });
      assert.equal(row.count, 1);
    });
    await check("Interest retries do not reserve a game slot and wrong host cannot convert", async () => {
      const item = manifest.intents[0];
      const ownerIndex = manifest.actors.findIndex(a => a.uuid === item.host);
      const owner = await actor(ownerIndex);
      const player = await actor(2);
      const game = await create(ownerIndex);
      const input = { target_intent: item.id, wants_to_play: true };
      assert.equal(await rpc(player, "sportmap_set_intent_interest", input), "saved");
      assert.equal(await rpc(player, "sportmap_set_intent_interest", input), "saved");
      assert.equal(await rpc(await actor(3), "sportmap_convert_play_intent", { target_intent: item.id, target_game: game.id }), "forbidden");
      assert.equal(await rpc(owner, "sportmap_convert_play_intent", { target_intent: item.id, target_game: game.id }), "saved");
      const [row] = await db.query("select count(*)::int as count from sportmap.participations where game_id=$1", [game.id], { readOnly: true });
      assert.equal(row.count, 0);
    });
    await check("Intent pagination returns disjoint pages with a real cursor", async () => {
      const a = await actor(3);
      const input = { country: "VN", filter_city: manifest.catalog.city, filter_sport: "badminton", mine_only: false, before_intent: null };
      const first = await rpc(a, "sportmap_play_intents_page", input);
      assert.equal(first.intents.length, 20);
      assert.ok(first.older);
      const second = await rpc(a, "sportmap_play_intents_page", { ...input, before_intent: first.older });
      assert.equal(second.intents.length, 4, "One of the 25 fixtures was converted by the prior scenario.");
      assert.equal(first.intents.filter(a => second.intents.some(b => b.id === a.id)).length, 0);
    });
    await check("Profile validates modes and keeps private notes within the owner RPC", async () => {
      const a = await actor(60);
      const input = { target_city: manifest.catalog.city, discovery_mode: "hidden", target_time: "weekend", target_style: "social",
        sport_ids: ["badminton"], area_note: "Ghi chú riêng QA", nickname: "Người thử", introduction: "Chơi cùng nhóm.",
        sport_levels: { badminton: "advanced" }, target_cell: "v1:14333:4786" };
      assert.equal(await rpc(a, "sportmap_save_discovery_profile", input), "saved");
      assert.equal(await rpc(a, "sportmap_my_discovery_mode"), "hidden");
      assert.equal(await rpc(a, "sportmap_save_discovery_profile", { ...input, discovery_mode: "public-gps" }), "invalid");
      assert.equal(await rpc(a, "sportmap_save_discovery_profile", { ...input, nickname: "qa@example.test" }), "invalid");
      assert.equal((await rpc(a, "sportmap_my_player_details")).levels.badminton, "advanced");
      assert.ok(!JSON.stringify(await rpc(await actor(3), "sportmap_my_player_profile")).includes("Ghi chú riêng QA"));
    });
    await check("Privacy thresholds separate visible and anonymous groups", async () => {
      const viewer = await actor(56);
      const cell = "v1:14333:4786";
      const selected = manifest.actors.slice(56, 63);
      for (const a of selected) await db.query("update sportmap.player_profiles set visible=false,play_cell=$2 where user_id=$1", [a.uuid, cell]);
      for (const a of selected.slice(0, 4)) await db.query("update sportmap.player_profiles set visible=true,disclose_profile=true,play_style='practice' where user_id=$1", [a.uuid]);
      const input = { country: "VN", target_sport: "badminton", search_cell: cell, radius_km: 1, target_level: null, target_time: null, target_style: null };
      const found = await rpc(viewer, "sportmap_find_players_in_area", input);
      assert.equal(found.status, "ok");
      assert.equal(found.players.length, 3);
      for (const key of ["user_id", "play_cell", "lat", "lng", "email", "distance"]) assert.ok(found.players.every(p => !(key in p)));
      await db.query("update sportmap.player_profiles set visible=false where user_id=$1", [selected[3].uuid]);
      assert.equal((await rpc(viewer, "sportmap_find_players_in_area", input)).players.length, 0);
      for (const a of selected.slice(1, 3)) await db.query("update sportmap.player_profiles set disclose_profile=false where user_id=$1", [a.uuid]);
      for (const a of selected.slice(3, 5)) await db.query("update sportmap.player_profiles set visible=true,disclose_profile=true where user_id=$1", [a.uuid]);
      assert.equal((await rpc(viewer, "sportmap_find_players_in_area", input)).players.length, 0, "Two anonymous plus two profile cards do not form a group of four.");
    }, true);
    await check("Radar opt-in signals require three others and expire without returning identities", async () => {
      const ids = [56, 57, 58, 59];
      for (const index of ids) {
        await db.query("update sportmap.player_profiles set visible=true,play_cell='v1:14333:4786' where user_id=$1", [manifest.actors[index].uuid]);
        const result = await rpc(await actor(index), "sportmap_set_ready_radar", { country: "VN", target_sport: "badminton" });
        assert.ok(result);
      }
      const status = await rpc(await actor(56), "sportmap_scan_ready_radar", { country: "VN" });
      assert.equal(status.status, "ok");
      assert.equal(status.hasGroup, true);
      for (const key of ["players", "count", "lat", "lng", "play_cell"]) assert.ok(!(key in status));
      await db.query("update sportmap.ready_radar set expires_at=now()-interval '1 second' where user_id=$1", [manifest.actors[59].uuid]);
      await db.query("update sportmap.ready_radar set next_scan_at=now()-interval '1 second' where user_id=$1", [manifest.actors[56].uuid]);
      assert.equal((await rpc(await actor(56), "sportmap_scan_ready_radar", { country: "VN" })).hasGroup, false);
    }, true);
    await check("Regular users cannot see moderation queues or grant themselves moderation", async () => {
      const a = await actor(96);
      assert.equal(await rpc(a, "sportmap_is_moderator"), false);
      assert.deepEqual(await rpc(a, "sportmap_moderation_queue"), []);
      const write = await a.client.schema("sportmap").from("moderators").insert({ user_id: a.actor.uuid, country_code: "VN" });
      assert.ok(write.error);
    });
    await check("Attendance rejects early completion and records agreement after the start", async () => {
      const game = await create(89, 2);
      const player = await confirm(game, 90);
      assert.equal(await rpc(game.owner, "sportmap_complete_game", { target_game: game.id }), "unavailable");
      await db.query("update sportmap.games set starts_at=now()-interval '1 hour' where id=$1", [game.id]);
      assert.equal(await rpc(await actor(3), "sportmap_complete_game", { target_game: game.id }), "forbidden");
      assert.equal(await rpc(game.owner, "sportmap_complete_game", { target_game: game.id }), "saved");
      assert.equal(await rpc(game.owner, "sportmap_record_attendance", { target_game: game.id, target_player: player.actor.uuid, present: true, explanation: "" }), "saved");
      assert.equal(await rpc(player, "sportmap_record_attendance", { target_game: game.id, target_player: player.actor.uuid, present: true, explanation: "" }), "saved");
      const trust = await rpc(player, "sportmap_my_trust");
      assert.ok(trust);
    }, true);
    await check("Parallel due jobs do not duplicate fixture notifications", async () => {
      const game = await create(99, 2);
      const player = await confirm(game, 97);
      for (const member of [game.owner, player]) assert.equal(await rpc(member, "sportmap_save_notification_preferences", { reminders_enabled: true, messages_enabled: false }), "saved");
      await db.query("update sportmap.games set starts_at=now()+interval '30 minutes' where id=$1", [game.id]);
      const jobs = database({ ...config, adminDatabaseUrl: config.jobsDatabaseUrl });
      try {
        await Promise.all([jobs.query("select public.sportmap_process_due_jobs()"), jobs.query("select public.sportmap_process_due_jobs()")]);
      } finally { await jobs.close(); }
      const notices = await db.query("select recipient_id,count(*)::int as copies from sportmap.user_notifications where kind='reminder' and target_path=$1 group by recipient_id", ["/games/" + game.id]);
      assert.equal(notices.length, 2);
      assert.ok(notices.every(notice => notice.copies === 1));
      for (const member of [game.owner, player]) assert.ok((await rpc(member, "sportmap_my_notifications")).some(notice => notice.target_path === "/games/" + game.id && notice.kind === "reminder"));
      const rows = await db.query("select n.recipient_id,n.dedup_key,count(*)::int as copies from sportmap.user_notifications n join auth.users u on u.id=n.recipient_id where u.raw_app_meta_data->>'qa_run'=$1 group by n.recipient_id,n.dedup_key having count(*)>1", [manifest.runId]);
      assert.equal(rows.length, 0);
    }, true);
    const { extraCore } = await import("./extra.mjs");
    await extraCore(state, { actor, check, create, confirm, db });
    const { testDiscoveryGrants } = await import("./grants.mjs");
    await check("Discovery grants gate invitations; hiding cancels pending invites and expired grants fail closed", () => testDiscoveryGrants(state, { actor, db }), true);
    await check("Fresh OTP deletion removes only its synthetic actor and revokes Auth access", async () => {
      const index = 93;
      const a = await actorSession(state, index, { fresh: true });
      assert.equal(await rpc(a, "sportmap_delete_my_account", { confirmation: "wrong" }), "invalid");
      const before = (await db.query("select count(*)::int as count from auth.users"))[0].count;
      assert.equal(await rpc(a, "sportmap_delete_my_account", { confirmation: "DELETE" }), "deleted");
      manifest.deletedActors.push(a.actor.logicalId);
      const after = (await db.query("select count(*)::int as count from auth.users"))[0].count;
      assert.equal(after, before - 1);
      const response = await fetch(new URL("/auth/v1/user", config.supabaseUrl), { headers: { apikey: config.publishableKey, authorization: "Bearer " + a.session.access_token } });
      assert.equal(response.status, 403);
      assert.equal((await response.json()).code, 403);
    }, true);
  } finally {
    await db.close();
    await saveManifest(state);
  }
}
