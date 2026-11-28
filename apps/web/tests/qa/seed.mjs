import {readdir} from "node:fs/promises";
import { randomUUID } from "node:crypto";
import { load, database, actorSession, rpc, saveManifest, delay } from "./lib.mjs";

export async function seedFixtures() {
  const state = await load();
  const { config, manifest } = state;
  const db = database(config);
  try {
    const migrationRows = await db.query("select count(*)::int as count from supabase_migrations.schema_migrations", [], { readOnly: true });
    const expected=(await readdir(new URL("../../../../supabase/migrations/",import.meta.url))).filter(name=>name.endsWith(".sql")).length;
    if (migrationRows[0].count !== expected) throw new Error("Backend migrations differ from the checked-out QA version.");
    const catalog = await db.query("select vs.venue_id,vs.sport_id,v.city_id from sportmap.venue_sports vs join sportmap.venues v on v.id=vs.venue_id join sportmap.cities c on c.id=v.city_id where v.is_public and c.country_code='VN' order by vs.sport_id,vs.venue_id", [], { readOnly: true });
    const badminton = catalog.find(row => row.sport_id === "badminton");
    if (!badminton) throw new Error("Expected a public badminton venue in this backend.");
    manifest.catalog = { venue: badminton.venue_id, city: badminton.city_id, sport: "badminton" };
    if (config.target === "local") {
      await db.query("update sportmap.cities set ready_radar_enabled=true where id=$1", [badminton.city_id]);
      await db.query("update sportmap.games set status='draft' where id like 'sample-%'");
      for (const actor of manifest.actors) {
        await db.query(`insert into sportmap.player_profiles
          (user_id,city_id,visible,play_time,play_style,display_name,bio,play_cell,disclose_profile,is_demo)
          values ($1,$2,$3,'weekend','social',$4,'Chơi giao lưu cùng nhóm thử.',$5,$6,true)
          on conflict (user_id) do nothing`,
        [actor.uuid, badminton.city_id, actor.mode !== "stealth" && actor.cohort !== "core", actor.nickname, actor.cell, actor.mode === "profile"]);
        await db.query("insert into sportmap.player_sports(user_id,sport_id,skill_level) values ($1,'badminton','intermediate') on conflict do nothing", [actor.uuid]);
      }
      await db.query("insert into sportmap.moderators(user_id,country_code) values ($1,'VN') on conflict do nothing", [manifest.actors[98].uuid]);
    }
    if (!manifest.fixturesSeeded) {
      for (let index = 0; index < 150; index++) {
        const id = manifest.runId + "-game-" + String(index).padStart(3, "0");
        const host = manifest.actors[index % 20].uuid;
        const starts = new Date(Date.parse(manifest.t0) + (index < 120 ? 6 : -2) * 3600000 + index * 60000).toISOString();
        const status = index >= 145 ? "cancelled" : index >= 140 ? "closed" : "open";
        const slots = index >= 135 && index < 140 ? 0 : 4;
        await db.query(`insert into sportmap.games
          (id,sport_id,venue_id,title_vi,title_en,starts_at,open_slots,level,fee_minor,status,host_user_id,description)
          values ($1,'badminton',$2,'QA kèo thử','QA fixture game',$3,$4,'intermediate',0,$5,$6,$7)
          on conflict (id) do nothing`,
        [id, badminton.venue_id, starts, slots, status, host, "Dữ liệu QA " + manifest.runId]);
        if (!manifest.games.some(game => game.id === id)) manifest.games.push({ id, host, initialSlots: slots, status, starts, kind: index === 0 ? "history" : "catalog" });
        if (index % 20 === 0) await saveManifest(state);
      }
      for (let index = 0; index < 25; index++) {
        const id = manifest.intents[index]?.id ?? randomUUID();
        if (!manifest.intents[index]) manifest.intents.push({ id, host: manifest.actors[80 + index % 8].uuid });
        await saveManifest(state);
        await db.query(`insert into sportmap.play_intents
          (id,host_id,sport_id,city_id,description,preferred_time)
          values ($1,$2,'badminton',$3,$4,'weekend') on conflict (id) do nothing`,
        [id, manifest.actors[80 + index % 8].uuid, badminton.city_id, "Lời rủ QA " + manifest.runId]);
      }
      const historyGame = manifest.games[0];
      const participant = manifest.actors[64].uuid;
      await db.query("insert into sportmap.participations(game_id,player_id,status) values ($1,$2,'confirmed') on conflict do nothing", [historyGame.id, participant]);
      await db.query("update sportmap.games set open_slots=3 where id=$1", [historyGame.id]);
      manifest.historyRequests ??= Array.from({ length: 110 }, () => randomUUID());
      await saveManifest(state);
      for (let index = 0; index < 110; index++) {
        await db.query("insert into sportmap.game_messages(game_id,sender_id,request_id,body) values ($1,$2,$3,$4) on conflict (sender_id,request_id) do nothing",
          [historyGame.id, index % 2 === 0 ? historyGame.host : participant, manifest.historyRequests[index], "Tin nhắn thử " + index]);
      }
      manifest.fixturesSeeded = true;
      await saveManifest(state);
    }
    const { seedFullGames } = await import("./seed-full.mjs");
    await seedFullGames(state, db);
    console.log("Fixtures ready: " + manifest.actors.length + " actors, " + manifest.games.length + " games, " + manifest.intents.length + " intents.");
  } finally { await db.close(); }
}
