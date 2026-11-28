// Operator-only synthetic fixtures. Never run hosted writes without release authorization.
import path from "node:path";
import { randomUUID } from "node:crypto";
import { actorSession, configPath, database, privateJson, qaRoot, readJson, rpc, safeFailure, validateConfig } from "./lib.mjs";
import { makeManifest } from "./factory.mjs";
import { provision } from "./prepare.mjs";
import { cleanup } from "./cleanup.mjs";

const city = "ho-chi-minh-city";
const runPath = target => path.join(qaRoot, "demo", target, "manifest.json");
const levels = ["beginner", "intermediate", "advanced", "competitive"];
const times = ["flexible", "weekday-evening", "weekend"];
const styles = ["social", "practice", "beginner-friendly"];
const bios = [
  "Mình thích đánh giao lưu buổi tối, có thể ghép với bạn mới.",
  "Cuối tuần hay luyện kỹ thuật, ưu tiên nhóm chơi đều và vui vẻ.",
  "Mình đang tập lại sau thời gian nghỉ và thích nhóm chơi nhẹ nhàng.",
  "Thích đổi bạn đánh để thử nhiều lối chơi, linh hoạt về giờ.",
];
const areas = [
  { cell: "v1:14333:4790", name: "Phú Nhuận" },
  { cell: "v1:14335:4790", name: "Bình Thạnh" },
  { cell: "v1:14332:4790", name: "Tân Bình" },
];

function makeDemoManifest(config) {
  const manifest = makeManifest(config.target, process.env.QA_SOURCE_SHA || "staging-demo", { seed: 20261109 });
  manifest.actors = manifest.actors.slice(0, 60).map((actor, index) => {
    const position = index % 20;
    return { ...actor, nickname: actor.nickname.replace(/ U\d+$/, " · Mẫu " + (index + 1)), mode: position < 16 ? "profile" : position < 19 ? "anonymous" : "stealth" };
  });
  return manifest;
}

async function catalog(db, config) {
  return db.query(`select distinct on (v.id) v.id, v.name, v.area, s.id as sport,
      s.name_vi as label, s.game_fields
    from sportmap.venues v join sportmap.venue_sports vs on vs.venue_id=v.id
    join sportmap.sports s on s.id=vs.sport_id
    where v.city_id=$1 and v.is_public and (v.id like 'osm-%' or $2)
    order by v.id, s.sort_order limit 40`, [city, config.target === "local"], { readOnly: true });
}

async function populate(config, manifestPath) {
  const db = database(config);
  try {
    const venues = await catalog(db, config);
    if (venues.length < 2) throw new Error("Need at least two public TP.HCM venues.");
    const state = await provision(config, { manifestPath, newManifest: () => makeDemoManifest(config) });
    const { manifest } = state;
    const games = venues.flatMap((venue, venueIndex) => Array.from({ length: 4 }, (_, day) => {
      const id = `${manifest.runId}-demo-${venue.id}-${day + 1}`;
      const host = manifest.actors[(venueIndex * 4 + day) % manifest.actors.length].uuid;
      const formats = venue.game_fields.find(field => field.id === "format")?.options ?? [];
      const hasDoubles = formats.some(option => option.id === "doubles");
      const choices = hasDoubles ? { format: "doubles" } : venue.sport === "football" ? { "solo-recruitment": "open" } : {};
      return { id, host, venue: venue.id, sport: venue.sport, startsInHours: 3 + 24 * [0, 1, 4, 11][day] + venueIndex % 3,
        title: "[Mẫu] " + venue.label + " · " + ["Làm quen", "Luyện tập", "Nhóm cuối tuần", "Thi đấu"][day],
        slots: hasDoubles ? 3 : venue.sport === "football" ? 5 : 4, level: levels[day], choices };
    }));
    for (const game of games) {
      if (!manifest.games.some(existing => existing.id === game.id)) manifest.games.push({ id: game.id, host: game.host });
    }
    while (manifest.intents.length < 12) {
      const host = manifest.actors[manifest.intents.length].uuid;
      manifest.intents.push({ id: randomUUID(), host });
    }
    await privateJson(manifestPath, manifest);
    const profiles = manifest.actors.map((actor, index) => ({
      user_id: actor.uuid, display_name: actor.nickname, play_cell: areas[Math.floor(index / 20)].cell, area_note: areas[Math.floor(index / 20)].name,
      visible: actor.mode !== "stealth", disclose: actor.mode === "profile", time: times[index % 3],
      style: styles[Math.floor(index / 4) % 3], bio: bios[index % 4] + " Thường chơi ở khu " + areas[Math.floor(index / 20)].name + ".", level: levels[index % 4],
    }));
    const sports = [...new Set(venues.map(venue => venue.sport))];
    const intents = manifest.intents.map((intent, index) => ({ ...intent, sport: sports[index % sports.length],
      description: "[Mẫu] " + ["Rủ lập nhóm chơi đều ở ", "Tìm bạn mới giao lưu ở ", "Gom người cho một buổi tập ở "][index % 3]
        + areas[Math.floor(index / 4)].name + ". Dùng để thử SportMap.", time: times[index % 3] }));
    const [result] = await db.query(`with actors as (
        select a.* from jsonb_to_recordset($1::text::jsonb) as a(user_id uuid, display_name text, play_cell text,
          area_note text, visible boolean, disclose boolean, time text, style text, bio text, level text)
        join auth.users u on u.id=a.user_id and u.raw_app_meta_data->>'qa_run'=$2
          and u.raw_app_meta_data->>'qa_owner'='sportmap-qa-v1' and u.email like '%@sportmap.test'
        join sportmap.cities c on c.id=$3 and extensions.st_intersects(c.bounds,sportmap.play_cell_bounds(a.play_cell))
      ), owned as (select * from actors where (select count(*) from actors)=$7),
      profiles as (
        insert into sportmap.player_profiles (user_id, city_id, display_name, play_cell, private_area_note,
          visible, disclose_profile, play_time, play_style, bio, is_demo)
        select user_id,$3,display_name,play_cell,area_note,visible,disclose,time,style,bio,true from owned
        on conflict (user_id) do update set is_demo=true where sportmap.player_profiles.is_demo returning user_id
      ), preferences as (
        insert into sportmap.player_sports (user_id,sport_id,skill_level,preference)
        select a.user_id,s.id,a.level,(
          select option->>'id' from jsonb_array_elements(s.game_fields) f
          cross join lateral jsonb_array_elements(f->'options') option where f->>'id'=s.profile_field limit 1
        ) from profiles p join owned a using(user_id) cross join sportmap.sports s where s.id=any($4::text[])
        on conflict do nothing
      ), games as (
        insert into sportmap.games(id,host_user_id,sport_id,venue_id,title_vi,title_en,starts_at,open_slots,level,fee_minor,status,description,game_choices)
        select g.id,g.host,g.sport,g.venue,g.title,'Demo game', date_trunc('hour',now())+g."startsInHours"*interval '1 hour',
          g.slots,g.level,0,'open','Kèo mẫu để thử SportMap. Lịch này không phải lịch đặt sân.',g.choices
        from jsonb_to_recordset($5::text::jsonb) as g(id text,host uuid,sport text,venue text,title text,"startsInHours" integer,slots integer,level text,choices jsonb)
        join owned a on a.user_id=g.host join sportmap.venues v on v.id=g.venue and v.is_public and v.city_id=$3
        join sportmap.venue_sports vs on vs.venue_id=v.id and vs.sport_id=g.sport
        on conflict (id) do nothing returning venue_id
      ), intents as (
        insert into sportmap.play_intents(id,host_id,sport_id,city_id,description,preferred_time)
        select i.id,i.host,i.sport,$3,i.description,i.time
        from jsonb_to_recordset($6::text::jsonb) as i(id uuid,host uuid,sport text,description text,time text) join owned a on a.user_id=i.host
        on conflict (id) do nothing returning id
      ) select (select count(*)::int from profiles) as profiles,(select count(*)::int from games) as new_games,
        (select count(distinct venue_id)::int from games) as new_venues,(select count(*)::int from intents) as new_intents`,
    [JSON.stringify(profiles), manifest.runId, city, sports, JSON.stringify(games), JSON.stringify(intents), profiles.length]);
    if (result.profiles !== profiles.length) throw new Error("Demo profile ownership or area mismatch.");
    console.log(JSON.stringify({ run: manifest.runId, ...result }));
  } finally { await db.close(); }
}

const config = validateConfig(await readJson(configPath));
const manifestPath = runPath(config.target);
try {
  switch (process.argv[2]) {
    case "populate": await populate(config, manifestPath); break;
    case "verify": {
      const manifest = await readJson(manifestPath);
      const actor = await actorSession({ config, manifest, manifestPath }, 59, { fresh: true, saveSession: false });
      const data = await rpc(actor, "sportmap_find_players_in_area_v2", {
        country: "VN", target_sport: "badminton", search_cell: areas[0].cell, radius_km: 10,
      });
      const demos = data.players?.filter(player => player.demo && player.alias?.includes(" · Mẫu ")) ?? [];
      if (data.status !== "ok" || demos.length < 3 || !demos.every(p => p.bio && p.city && p.level && p.time && p.style && !p.play_cell)) {
        throw new Error("Demo discovery did not return complete privacy-safe cards.");
      }
      console.log(JSON.stringify({ run: manifest.runId, discoverableDemoCards: demos.length,
        anonymousCards: data.players.filter(player => player.anonymous).length }));
      break;
    }
    case "cleanup": await cleanup({ config, manifest: await readJson(manifestPath), manifestPath }); break;
    default: throw new Error("Use populate, verify or cleanup.");
  }
} catch (error) {
  console.error(JSON.stringify(safeFailure(error)));
  process.exitCode = 1;
}
