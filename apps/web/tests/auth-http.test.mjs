import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { createServer } from "node:http";
import { once } from "node:events";
import { test } from "node:test";
import { setTimeout } from "node:timers/promises";
import { writeFile, readFile, access, mkdir } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { PGLiteSocketServer } from "@electric-sql/pglite-socket";
import postgres from "postgres";
import { serializeSocketExchanges } from "./fixtures/serial-socket.mjs";
import { initializeDatabase, newDatabase } from "./fixtures/db.mjs";

const email = "player@example.test";
const hostEmail = "host@example.test";
const code = "135790";
const sessionLifetime=process.env.SPORTMAP_V3_REVIEW==='1'?3600:900;
const password = "Local-only test password 2026!";
const recoveryEmail = "recovery@example.test";
const recoveryCode = "246802";
const signupUser = {id:"8165e857-75a9-4a70-a455-e9c67762fc4b",email:"signup@example.test",aud:"authenticated",role:"authenticated"};
const user = { id: "47a73f0a-4f39-4cb0-9f69-ac497459721b", email, aud: "authenticated", role: "authenticated" };
const host = { ...user, id: "0cbb21f0-d4c9-4ce0-a456-5c68de99e544", email: hostEmail };
const recoveryUser = { ...user, id: "05820d9a-e403-4682-a7b5-9c10a534ef72", email: recoveryEmail };
const payload = (value) => Buffer.from(JSON.stringify(value)).toString("base64url");

async function listen(server) {
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  return "http://127.0.0.1:" + server.address().port;
}

function formFields(html, matcher = () => true, includeHeader = false) {
  // Streamed Suspense chunks can place forms outside the first serialized main.
  // Exclude the header's sign-out form, then inspect all page chunks.
  if (!includeHeader) html = html.replace(/<header\b[^>]*>.*?<\/header>/gs, "");
  html = html.replace(/<aside\b[^>]*>.*?<\/aside>/gs, "");
  const form = html.match(/<form\b[^>]*>.*?<\/form>/gs)?.find(matcher);
  assert.ok(form, "Expected a server-rendered form");
  const fields = new FormData();
  for (const input of form.matchAll(/<input\b[^>]*>/g)) {
    const name = input[0].match(/\bname="([^"]+)"/)?.[1];
    if (!name) continue;
    const value = input[0].match(/\bvalue="([^"]*)"/)?.[1] ?? "";
    fields.set(name, value.replace(/&quot;|&#x27;|&lt;|&gt;|&amp;/g, (entity) =>
      ({ "&quot;": '"', "&#x27;": "'", "&lt;": "<", "&gt;": ">", "&amp;": "&" })[entity],
    ));
  }
  assert.ok([...fields.keys()].some((name) => name.startsWith("$ACTION_")));
  return fields;
}

test("invited users sign in, create, discover, request and approve a real PostGIS game", {
  timeout: process.env.SPORTMAP_V3_REVIEW==='1'?3600000:process.env.SPORTMAP_V3_UI==='1'?600000:process.env.SPORTMAP_AA_UI==="1"?300000:process.env.SPORTMAP_MANUAL_UI === "1" ? 3_600_000 : process.env.SPORTMAP_BROWSER_SMOKE === "1" || process.env.SPORTMAP_PAGING_SMOKE === "1" || process.env.SPORTMAP_LOCATION_SMOKE === "1" || process.env.SPORTMAP_RESPONSIVE_SMOKE === "1" || process.env.SPORTMAP_SCROLLBAR_SMOKE === "1" || process.env.SPORTMAP_PASSWORD_SMOKE === "1" ? 300000 : 120000,
}, async (t) => {
  assert.ok(process.env.SPORTMAP_AA_WORKER!=='1'||process.env.SPORTMAP_AA_UI==='1','Worker QA requires SPORTMAP_AA_UI=1; never silently test the Node server instead.');
  const realPostgres=process.env.SPORTMAP_AA_WORKER==='1'?await(await import('./fixtures/aa-postgres-runtime.mjs')).createAARealPostgres(t):null;
  const engine = realPostgres?.engine??newDatabase();
  await initializeDatabase(engine);
  if(process.env.SPORTMAP_V2_UI==='1'||process.env.SPORTMAP_V2_BASELINE==='1')await(await import('./fixtures/discovery-v2-visual-data.mjs')).pinV2VisualData(engine);
  if(process.env.SPORTMAP_AA_UI==='1')await engine.exec('update sportmap.aa_capability set ready=true,profile_policy=true');
  const v5Locations = process.env.SPORTMAP_V5_LOCATIONS_UI === "1";
  const v5ReleaseSmoke = process.env.SPORTMAP_V5_RELEASE_SMOKE === "1";
  assert.ok(!v5ReleaseSmoke || v5Locations, "Release smoke needs the V5 fixture capabilities.");
  const v5Capability = v5Locations || process.env.SPORTMAP_V5_MEASURE === "1";
  if(process.env.SPORTMAP_V3_UI==='1'){const {importSearchRegions}=await import('../scripts/import-search-regions.mjs');await importSearchRegions(engine,fileURLToPath(new URL('../../../.local/qa/ux-v3/source/regions.ndjson',import.meta.url)),{writeCities:true,withFamiliar:v5Locations});}
  if(process.env.SPORTMAP_V2_UI==='1')await engine.exec('update sportmap.aa_capability set search_ready=true');
  if (v5Capability) {
    assert.equal(process.env.SPORTMAP_AA_UI, "1", "V5 location QA requires the AA contract");
    assert.equal(process.env.SPORTMAP_V3_UI, "1", "V5 location QA requires the region catalog");
    await engine.exec("update sportmap.countries set session_locations_enabled=true where code='VN'");
    if (v5Locations) await engine.exec("update sportmap.countries set core_features_enabled=true,sport_groups_enabled=true where code='VN'");
  }
  await engine.query("insert into auth.users (id) values ($1), ($2), ($3)", [user.id, host.id, recoveryUser.id]);
  await engine.exec("insert into auth.sessions(id,user_id) select id,id from auth.users");
  const databaseServer = realPostgres?.server??new PGLiteSocketServer({ db: engine, host: "127.0.0.1", port: 0, maxConnections: 10 });
  if(!realPostgres)serializeSocketExchanges(databaseServer);
  await databaseServer.start();
  // Route mock PostgREST through the multiplexer too. Native PGlite RPC calls
  // can otherwise replace the app socket's unnamed statement between Parse/Bind.
  const fixtureConnection=new URL("postgres://postgres@"+databaseServer.getServerConn()+"/postgres?sslmode=disable");if(realPostgres)fixtureConnection.password='local-fixture-only';
  const fixtureDatabaseUrl=fixtureConnection.href;
  const rpcDatabase = postgres(fixtureDatabaseUrl, { max: 1, prepare: true, fetch_types: false });
  // Fixture setup/inspection must use that same protocol queue as well. Direct
  // engine.query calls can interleave with a prefetched RPC's SET LOCAL/COMMIT
  // or overwrite an app connection's unnamed Parse/Bind statement.
  const adminDatabase = postgres(fixtureDatabaseUrl, { max: 1, prepare: false, fetch_types: false });
  const db = {
    query: async (sql, parameters = []) => ({ rows: await adminDatabase.unsafe(sql, parameters) }),
    exec: (sql) => adminDatabase.unsafe(sql).simple(),
  };
  let providerUrl;
  const mediaEnabled = v5Locations || process.env.SPORTMAP_V4_COMPLETE_UI === "1";
  const mediaTransport=mediaEnabled?(await import('./fixtures/profile-media-transport.mjs')).profileMediaTransport({database:rpcDatabase,origin:()=>providerUrl}):null;

  const now = Math.floor(Date.now() / 1000);
  const accessToken = [
    payload({ alg: "HS256", typ: "JWT" }),
    payload({ sub: user.id, email, aud: "authenticated", role: "authenticated", exp: now + sessionLifetime, iat: now }),
    Buffer.from("local-test").toString("base64url"),
  ].join(".");
  const nextAccessToken = [
    payload({ alg: "HS256", typ: "JWT" }),
    payload({ sub: user.id, email, aud: "authenticated", role: "authenticated", exp: now + sessionLifetime, iat: now }),
    Buffer.from("local-test-rotated").toString("base64url"),
  ].join(".");
  const hostToken = [
    payload({ alg: "HS256", typ: "JWT" }),
    payload({ sub: host.id, email: host.email, aud: "authenticated", role: "authenticated", exp: now + sessionLifetime, iat: now }),
    Buffer.from("local-test-host").toString("base64url"),
  ].join(".");
  const rpc = {
    sportmap_my_avatar_sharing:{keys:[]},sportmap_set_avatar_sharing:{keys:['expected_request','enable']},
    sportmap_propose_venue:{keys:["request_id","proposal_kind","target_venue","venue_name","venue_address","evidence_url","proposal_note"]},
    sportmap_venue_proposal_queue:{keys:["before_id"]},
    sportmap_review_venue_proposal:{keys:["proposal_id","expected_revision","decision","review"]},
    sportmap_game_view_context:{keys:["target_game","include_cover"]},
    sportmap_game_view_context_v5:{keys:["target_game","include_cover"]},
    sportmap_aa_capability:{keys:[]},sportmap_search_capability:{keys:[]},sportmap_my_sport_domains:{keys:[]},sportmap_my_availability:{keys:[]},
    sportmap_public_player_profile:{keys:["target_profile"]},sportmap_set_profile_visibility:{keys:["mode"]},
    sportmap_player_profile_page:{keys:["target_profile","country","include_onboarding"]},
    sportmap_my_web_shell:{keys:["include_avatar","include_preferences"]},
    sportmap_save_discovery_profile_v5:{keys:["target_city","discovery_mode","target_time","target_style","sport_ids","area_note","nickname","introduction","sport_levels","target_cell","sport_preferences","sport_domains","availability"]},
    sportmap_find_players_v5:{keys:["country","target_sport","search_area","target_level","target_time","target_style","criteria","include_avatar","overlap_only"]},
    sportmap_save_discovery_profile_v4:{keys:["target_city","discovery_mode","target_time","target_style","sport_ids","area_note","nickname","introduction","sport_levels","target_cell","sport_preferences","sport_domains","availability"]},
    sportmap_find_players_v4:{keys:["country","target_sport","search_cell","radius_km","target_level","target_time","target_style","domain_filter","include_avatar","overlap_only"]},
    sportmap_create_game_v3:{keys:["request_id","target_sport_id","target_venue_id","local_start","slots","game_level","game_choices","game_description","game_brief","source_intent","game_domain","goalkeepers","outfield_players"]},
    sportmap_create_preset_session:{keys:["request_id","target_country","target_sport_id","location","local_start","slots","game_level","game_choices","game_description","game_brief","source_intent","game_domain","goalkeepers","outfield_players","capacity","offline_guests","preset","preset_version","game_name"],jsonArrays:["offline_guests"]},
    sportmap_session_template:{keys:["target_country","source_game","template_id"]},
    sportmap_my_session_templates:{keys:["target_country","before_id"],list:true},
    sportmap_save_session_template:{keys:["target_country","source_game"]},
    sportmap_remove_session_template:{keys:["target_country","template_id"]},
    sportmap_group_publication:{keys:["target_country","occurrence"]},
    sportmap_publish_group_session:{keys:["request_id","target_country","occurrence","occurrence_version","pricing_version","allow_entry_reset","target_sport_id","location","local_start","slots","game_level","game_choices","game_description","game_brief","source_intent","game_domain","goalkeepers","outfield_players","capacity","offline_guests","preset","preset_version","game_name"],jsonArrays:["offline_guests"]},
    sportmap_publish_group_occurrence:{keys:["country","occurrence"]},
    sportmap_set_group_rsvp_v2:{keys:["country","occurrence","attending","expected_revision"]},
    sportmap_group_calendar:{keys:["country","target_group"]},
    sportmap_private_occurrence_attendees:{keys:["country","target_group","target_occurrence"]},
    sportmap_game_group_schedule:{keys:["target_game"]},
    sportmap_game_handover:{keys:["target_game"]},
    sportmap_manage_game_handover:{keys:["target_game","expected_revision","offer_key","operation","member_key"]},
    sportmap_group_handover:{keys:["country","target_group"]},
    sportmap_manage_group_handover:{keys:["country","target_group","offer_key","operation","member_key"]},
    sportmap_save_group_series:{keys:["country","target_group","expected_version","request_id","from_day","days","start_time","end_day"]},
    sportmap_change_group_occurrence:{keys:["country","target_group","target_occurrence","expected_version","expected_game_revision","request_id","new_local_start","reason"]},
    sportmap_rsvp_group_occurrence:{keys:["country","occurrence","expected_occurrence_version","expected_game_revision","attending"]},
    sportmap_session_email_preference:{keys:[]},
    sportmap_set_session_email_preference:{keys:["enabled"]},
    sportmap_create_session_v2:{keys:["request_id","target_country","target_sport_id","location","local_start","slots","game_level","game_choices","game_description","game_brief","source_intent","game_domain","goalkeepers","outfield_players","capacity","offline_guests"],jsonArrays:["offline_guests"]},
    sportmap_game_capacity:{keys:["target_game"]},
    sportmap_court_rotation:{keys:["target_game"]},
    sportmap_court_rotation_access:{keys:["target_game"]},
    sportmap_update_court_rotation:{keys:["target_game","expected_revision","expected_version","request_id","operation","seat_key","presence","assignments"]},
    sportmap_update_court_rotation_v2:{keys:["target_game","expected_revision","expected_version","request_id","operation","seat_key","presence","assignments","winning_sides"]},
    sportmap_my_pickleball_ratings:{keys:[],list:true},
    sportmap_save_pickleball_rating:{keys:["target_type","rating_value","expected_version","request_id"]},
    sportmap_pickleball_pair_reviews:{keys:[],list:true},
    sportmap_review_pickleball_pair:{keys:["target_game_id","expected_revision","operation","target_id"]},
    sportmap_my_fixed_pickleball_pairs:{keys:[],list:true},
    sportmap_my_game_pairs_v3:{keys:[],list:true},
    sportmap_release_pickleball_pair:{keys:["target_game_id","expected_revision","target_id"]},
    sportmap_badminton_rotation:{keys:["target_game"]},
    sportmap_badminton_rotation_access:{keys:["target_game"]},
    sportmap_update_badminton_rotation:{keys:["target_game","expected_revision","expected_version","request_id","operation","seat_key","presence","assignments"]},
    sportmap_editable_badminton_plan:{keys:["target_game"]},
    sportmap_change_badminton_plan:{keys:["target_game","expected_revision","request_id","plan","playing"]},
    sportmap_editable_tennis_courts:{keys:["target_game"]},
    sportmap_change_tennis_courts:{keys:["target_game","expected_revision","request_id","courts","slot_duration","playing"],jsonArrays:["courts"]},
    sportmap_editable_billiards_plan:{keys:["target_game"]},
    sportmap_change_billiards_plan:{keys:["target_game","expected_revision","request_id","format_id","plan","duration","playing"]},
    sportmap_accept_billiards_slot:{keys:["target_game_id","expected_revision","operation"]},
    sportmap_my_billiards_reconfirmations:{keys:[]},
    sportmap_activity_group_status:{keys:["target_game"]},
    sportmap_set_activity_group:{keys:["target_game_id","expected_revision","chosen_group","operation"]},
    sportmap_my_activity_groups:{keys:[]},
    sportmap_host_activity_groups:{keys:[]},
    sportmap_claim_activity_guest_seat:{keys:["target_game","link_token","chosen_group"]},
    sportmap_editable_running_plan:{keys:["target_game"]},
    sportmap_change_running_plan:{keys:["target_game","expected_revision","request_id","format_id","plan"]},
    sportmap_set_cycling_entry:{keys:["target_game","expected_revision","target_bike","uses_electric","arrival_mode","chosen_group","operation"]},
    sportmap_claim_cycling_guest_seat:{keys:["target_game","link_token","target_bike","uses_electric","chosen_group"]},
    sportmap_my_cycling_entry:{keys:["target_game"]},
    sportmap_host_cycling_entries:{keys:[]},
    sportmap_editable_cycling_plan:{keys:["target_game"]},
    sportmap_change_cycling_plan:{keys:["target_game","expected_revision","request_id","format_id","plan"]},
    sportmap_review_cycling_reconfirmation:{keys:["target_game","expected_revision","target_player","expected_token","approve"]},
    sportmap_set_pool_entry:{keys:["target_game","expected_revision","agreed_minimum","chosen_group","operation"]},
    sportmap_claim_pool_guest_seat:{keys:["target_game","link_token","agreed_minimum","chosen_group"]},
    sportmap_editable_swimming_pool_plan:{keys:["target_game"]},
    sportmap_change_swimming_pool_plan:{keys:["target_game","expected_revision","request_id","format_id","plan"]},
    sportmap_billiards_duel_result:{keys:["target_game"]},
    sportmap_record_billiards_duel_result:{keys:["target_game","expected_revision","expected_version","request_id","host_score","opponent_score"]},
    sportmap_update_session_capacity:{keys:["target_game","expected_revision","request_id","capacity"]},
    sportmap_session_location:{keys:["target_game"]},
    sportmap_session_terms:{keys:["target_game"]},
    sportmap_football_lineup_access:{keys:["target_game"]},
    sportmap_football_lineup:{keys:["target_game"]},
    sportmap_manage_football_side:{keys:["target_game","expected_revision","offer_key","operation","expected_version","member_seat","new_side"]},
    sportmap_create_football_opponent_intent:{keys:["request_id","target_city","intent_text","preferred","format_id","intensity"]},
    sportmap_create_team_opponent_intent_v2:{keys:["request_id","target_sport","target_city","intent_text","preferred","format_id","intensity","target_team"]},
    sportmap_my_opponent_teams_v2:{keys:["country"]},
    sportmap_opponent_target_v2:{keys:["country","target_intent"]},
    sportmap_play_intents_page_v3:{keys:["country","filter_city","filter_sport","mine_only","before_intent","filter_purpose","filter_format","filter_intensity"]},
    sportmap_my_sport_groups:{keys:["country"]},
    sportmap_request_group_membership:{keys:["country","code","nickname"]},
    sportmap_group_schedule_roles:{keys:["country"]},
    sportmap_create_sport_group:{keys:["country","request_id","group_kind","group_name","venue","sport","day_of_week","start_time","seats","from_intent"]},
    sportmap_create_meeting_group:{keys:["country","request_id","group_name","location","sport","day_of_week","start_time","seats","from_intent"]},
    sportmap_group_profile:{keys:["country","target_group"]},
    sportmap_manage_sport_group:{keys:["country","target_group","operation","item_key"]},
    sportmap_tennis_group_terms:{keys:["country","target_group"]},
    sportmap_save_tennis_group_terms:{keys:["country","target_group","expected_version","request_id","chosen_period","member_price","dropin_price","slot_duration"]},
    sportmap_football_match:{keys:["country","invite"]},
    sportmap_football_match_team:{keys:["country","team"]},
    sportmap_propose_football_match:{keys:["country","request_id","from_team","code","local_start","terms"]},
    sportmap_update_football_match:{keys:["country","invite","expected_revision","request_id","operation","local_start","terms"]},
    sportmap_team_match_v2:{keys:["country","invite"]},
    sportmap_team_match_team_v2:{keys:["country","team"]},
    sportmap_propose_team_match_v2:{keys:["country","target_sport","request_id","from_team","code","local_start","terms"]},
    sportmap_propose_team_match_from_post:{keys:["country","target_sport","request_id","from_team","target_intent","local_start","terms"]},
    sportmap_update_team_match_v2:{keys:["country","target_sport","invite","expected_revision","request_id","operation","local_start","terms"]},
    sportmap_save_football_lineup:{keys:["target_game","expected_revision","expected_version","request_id","assignments"]},
    sportmap_update_session_terms:{keys:["target_game","expected_revision","request_id","expected_terms","terms"]},
    sportmap_game_guests:{keys:["target_game"]},
    sportmap_reserve_guest_seat:{keys:["target_game","expected_revision","seat_id","guest_alias","guest_position"]},
    sportmap_release_guest_seat:{keys:["target_game","expected_revision","seat_id"]},
    sportmap_link_guest_seat:{keys:["target_game","expected_revision","seat_id","link_token"]},
    sportmap_claim_guest_seat:{keys:["target_game","link_token"]},
    sportmap_reschedule_session:{keys:["request_id","target_game_id","expected_revision","location","local_start","game_domain"]},
    sportmap_my_editable_domain:{keys:["target_game_id"]},sportmap_reschedule_game_v2:{keys:["target_game_id","expected_revision","target_venue_id","local_start","game_domain"]},
    sportmap_account_access: {keys:[]},
    sportmap_is_admin: {keys:[]},
    sportmap_claim_admin_invitation: {keys:[]},
    sportmap_admin_overview_v2:{keys:["days"]},
    sportmap_admin_records_v2:{keys:["section","query_text","page_number","filter_value","sort_order"]},
    sportmap_admin_list_v2:{keys:["section","query_text","page_number","filter_value"]},
    sportmap_admin_panel: {keys:["section","query_text","page_number"]},
    sportmap_admin_change: {keys:["operation","target","reason","country","expected_revision"]},
    sportmap_pair_contacts: { keys: ["target_game_id"], list: true },
    sportmap_my_game_pairs_v2: { keys: [], list: true },
    sportmap_change_game_pair: { keys: ["target_game_id","expected_revision","operation","target_id"] },
    sportmap_game_inbox_page: { keys: ["before_event"] },
    sportmap_notifications_page: { keys: ["before_notice"] },
    sportmap_my_notifications: { keys: [], list: true },
    sportmap_read_notification: { keys: ["notice_id"] },
    sportmap_unread_count: { keys: [] },
    sportmap_my_notification_preferences: { keys: [] },
    sportmap_save_notification_preferences: { keys: ["reminders_enabled","messages_enabled"] },
    sportmap_my_trust: { keys: [] },
    sportmap_is_moderator: { keys: [] },
    sportmap_moderation_queue: { keys: [], list: true },
    sportmap_public_cover_review_queue: {keys:[],list:true},
    sportmap_group_photo_queue: {keys:[],list:true},
    sportmap_resolve_report: { keys: ["report_id","decision"] },
    sportmap_delete_my_account: { keys: ["confirmation"] },
    sportmap_my_play_area: { keys: [] },
    sportmap_my_ready_radar: { keys: ["country"] },
    sportmap_set_ready_radar: { keys: ["country", "target_sport"] },
    sportmap_scan_ready_radar: { keys: ["country"] },
    sportmap_my_discovery_mode: { keys: [] },
    sportmap_save_discovery_profile_v2: { keys: ["target_city","discovery_mode","target_time","target_style","sport_ids","area_note","nickname","introduction","sport_levels","target_cell","sport_preferences"] },
    sportmap_find_players_in_area_v2: { keys: ["country","target_sport","search_cell","radius_km","target_level","target_time","target_style"] },
    sportmap_save_discovery_profile: { keys: ["target_city","discovery_mode","target_time","target_style","sport_ids","area_note","nickname","introduction","sport_levels","target_cell"] },
    sportmap_save_area_profile: { keys: ["target_city","make_visible","target_time","target_style","sport_ids","area_note","nickname","introduction","sport_levels","target_cell"] },
    sportmap_my_player_profile: { keys: [], list: true },
    sportmap_my_player_page: { keys: ["country", "include_aa"] },
    sportmap_my_games_snapshot: { keys: ["include_core", "include_session_plans"] },
    sportmap_my_account_snapshot: { keys: ["include_profile", "include_details", "include_avatar", "include_avatar_sharing", "include_core", "include_aa", "include_area"] },
    sportmap_my_inbox_snapshot: { keys: ["before_event", "before_notice", "include_feedback"] },
    sportmap_my_player_details: { keys: [] },
    sportmap_my_player_details_v5: { keys: [] },
    sportmap_save_player_profile: { keys: ["target_city","make_visible","target_time","target_style","sport_ids","area_note"] },
    sportmap_my_player_invites: { keys: [], list: true },
    sportmap_my_player_invites_v2: { keys: [], list: true },
    sportmap_start_direct_chat: { keys: ["target_game_id","target_profile","target_sport","message_text","client_request_id"] },
    sportmap_report_direct_message: { keys: ["message_id","report_reason"] },
    sportmap_answer_player_invite: { keys: ["target_invite", "answer"] },
    sportmap_update_player_profile: { keys: ["target_city","make_visible","target_time","target_style","sport_ids","area_note","nickname","introduction","sport_levels"] },
    sportmap_intent_games: { keys: ["target_intent"], list: true },
    sportmap_play_intents_page_v2: { keys: ["country","filter_city","filter_sport","mine_only","before_intent","filter_purpose"] },
    sportmap_create_play_intent_v2: { keys: ["request_id","target_sport","target_city","intent_text","preferred","target_purpose"] },
    sportmap_play_intents_page: { keys: ["country","filter_city","filter_sport","mine_only","before_intent"] },
    sportmap_edit_play_intent: { keys: ["target_intent","intent_text","preferred"] },
    sportmap_extend_play_intent: { keys: ["target_intent"] },
    sportmap_create_play_intent: { keys: ["request_id","target_sport","target_city","intent_text","preferred"] },
    sportmap_set_intent_interest: { keys: ["target_intent","wants_to_play"] },
    sportmap_convert_play_intent: { keys: ["target_intent","target_game"] },
    sportmap_cancel_play_intent: { keys: ["target_intent"] },
    sportmap_attendance_sheet: { keys: ["target_game"] },
    sportmap_attendance_case_status: { keys: ["target_game"] },
    sportmap_file_attendance_case: { keys: ["target_game","request_id","case_kind","note"] },
    sportmap_attendance_case_queue: { keys: [] },
    sportmap_admin_operations: { keys: ["target_country"] },
    sportmap_review_attendance_case: { keys: ["case_id","decision","note"] },
    sportmap_activity_departures: { keys: ["target_game"] },
    sportmap_report_activity_departure: { keys: ["target_game", "expected_revision"] },
    sportmap_session_expenses: { keys: ["target_game"] },
    sportmap_write_session_expense: { keys: ["target_game", "item_id", "request_id", "expected_version", "operation", "payload"] },
    sportmap_complete_game: { keys: ["target_game"] },
    sportmap_record_attendance: { keys: ["target_game","target_player","present","explanation"] },

    sportmap_my_conversations: { keys: [], list: true },
    sportmap_can_use_game_chat: { keys: ["target_game_id"] },
    sportmap_game_thread_page: { keys: ["target_game_id","before_message"] },
    sportmap_player_thread_page: { keys: ["target_invite","before_message"] },
    sportmap_send_game_message: { keys: ["target_game_id", "message_text", "client_request_id"] },
    sportmap_send_player_message: { keys: ["target_invite", "message_text", "client_request_id"] },
    sportmap_report_content: { keys: ["content_kind", "content_id", "report_reason"] },
    sportmap_my_slots: { keys: [], list: true },
    sportmap_my_waitlist_positions: { keys: [], list: true },
    sportmap_host_queue_v2: { keys: [], list: true },
    sportmap_host_queue: { keys: [], list: true },
    sportmap_my_waitlist_offers: { keys: [], list: true },
    sportmap_editable_game: { keys: ["target_game_id"], list: true },
    sportmap_reschedule_game: { keys: ["target_game_id", "expected_revision", "target_venue_id", "local_start"] },
    sportmap_reconfirm_slot: { keys: ["target_game_id", "expected_revision"] },
    sportmap_my_game_inbox: { keys: [], list: true },
    sportmap_read_game_inbox: { keys: ["target_event_id"] },
    sportmap_hosted_games: { keys: [], list: true },
    sportmap_cancel_game: { keys: ["target_game_id", "reason"] },
    sportmap_intent_draft: {keys:["target_intent"]},
    sportmap_create_football_recruitment: { keys: ["request_id","target_venue_id","local_start","game_level","game_choices","game_description","game_brief","source_intent","goalkeepers","outfield_players"] },
    sportmap_request_slot_v2: { keys: ["target_game_id","expected_revision","target_position"] },
    sportmap_create_game_v2: {keys:["request_id","target_sport_id","target_venue_id","local_start","slots","game_level","game_choices","game_description","game_brief","source_intent"]},
    sportmap_create_game: { keys: ["request_id", "target_sport_id", "target_venue_id", "local_start", "slots", "game_level", "game_choices", "game_description"] },
    sportmap_claim_waitlist: { keys: ["target_game_id", "expected_revision"] },
    sportmap_is_game_host: { keys: ["target_game_id"] },
    sportmap_request_slot: { keys: ["target_game_id", "expected_revision"] },
    sportmap_decide_slot: { keys: ["target_game_id", "target_player_id", "approve", "expected_revision"] },
    sportmap_withdraw_slot: { keys: ["target_game_id", "expected_revision"] },
  };
  let refreshes = 0;
  let userReads = 0;
  let detailsReads = 0;
  const faults = { answer: false };
  const sent = new Set();
  const recoverySent = new Set();
  const passwords = new Map([[email,password],[hostEmail,password]]);
  const authStats = { logins: 0, recoveryRequests: 0, recoveryVerifications: 0, passwordUpdates: 0, globalSignouts: 0 };
  const recoveryToken = [payload({alg:"HS256",typ:"JWT"}),payload({sub:recoveryUser.id,email:recoveryEmail,aud:"authenticated",role:"authenticated",exp:now+sessionLifetime,iat:now}),"local-recovery"].join(".");
  let recoveryRevoked = false;
  const signupStats={created:0,verified:0,resends:0};let signupConfirmed=false;
  const signupToken=[payload({alg:"HS256",typ:"JWT"}),payload({sub:signupUser.id,email:signupUser.email,aud:"authenticated",role:"authenticated",exp:now+sessionLifetime,iat:now}),"signup-test"].join(".");
  let revoked = false;
  const deletedUsers = new Set();
  const provider = createServer(async (request, response) => {
    const chunks=[];for await(const chunk of request)chunks.push(chunk);const bytes=Buffer.concat(chunks);
    const raw=bytes.toString('utf8');const body=raw&&request.headers['content-type']?.includes('application/json')?JSON.parse(raw):{};
    const activeToken = refreshes ? nextAccessToken : accessToken;
    const token = request.headers.authorization?.replace(/^Bearer /, "");
    const candidate = token === signupToken && signupConfirmed ? signupUser : token === hostToken && !faults.v3HostSignedOut ? host : token === recoveryToken && !recoveryRevoked ? recoveryUser : token === activeToken && !revoked ? user : null;
    const signedIn = candidate && !deletedUsers.has(candidate.id) ? candidate : null;
    function send(data, status = 200) {
      response.writeHead(status, { "content-type": "application/json" });
      response.end(JSON.stringify(data));
    }

    const url = new URL(request.url, "http://localhost");
    if(mediaTransport&&!faults.mediaBytes&&await mediaTransport({request,response,url,bytes,body}))return;
    if(url.pathname==="/auth/v1/signup") {
      if(faults.signupStatus)return send({code:"fixture_error",message:"Unavailable"},faults.signupStatus);
      signupStats.created++;
      if(body.email===signupUser.email&&!passwords.has(body.email))passwords.set(body.email,body.password);
      return send({user:signupUser,session:null});
    }
    if(url.pathname==="/auth/v1/resend") {assert.equal(body.type,"signup");signupStats.resends++;return send({});}
    if (url.pathname === "/auth/v1/token" && url.searchParams.get("grant_type") === "password") {
      authStats.logins++;
      if (faults.loginStatus) return send({code:"fixture_unavailable",message:"Unavailable"},faults.loginStatus);
      const actor = [user,host,recoveryUser,...(signupConfirmed?[signupUser]:[])].find(actor=>actor.email===body.email);
      if (!actor || !passwords.has(body.email) || passwords.get(body.email)!==body.password) return send({code:"invalid_credentials",message:"Invalid credentials"},400);
      if (actor===recoveryUser) recoveryRevoked=false;
      if(process.env.SPORTMAP_V3_UI==='1'){if(actor===host)faults.v3HostSignedOut=false;else if(actor===user)revoked=false;}
      return send({access_token:actor===signupUser?signupToken:actor===host?hostToken:actor===recoveryUser?recoveryToken:accessToken,refresh_token:actor===host?"local-test-host-refresh":actor===recoveryUser?"local-recovery-refresh":"local-test-refresh",expires_in:sessionLifetime,token_type:"bearer",user:actor});
    }
    if (url.pathname === "/auth/v1/recover") {
      authStats.recoveryRequests++;
      if (faults.recoveryStatus) return send({code:"fixture_unavailable",message:"Unavailable"},faults.recoveryStatus);
      if (body.email===recoveryEmail) recoverySent.add(body.email);
      return send({});
    }
    if (url.pathname === "/auth/v1/otp") {
      assert.equal(body.create_user, false);
      if (![email, hostEmail].includes(body.email)) return send({ code: "signup_disabled", message: "Invite only" }, 400);
      sent.add(body.email);
      return send({});
    }
    if (url.pathname === "/auth/v1/verify") {
      if(body.type==="signup") {
        if(signupConfirmed||body.email!==signupUser.email||body.token!=="864209"||!passwords.has(body.email))return send({code:"otp_expired",message:"Invalid code"},400);
        signupConfirmed=true;signupStats.verified++;
        await db.query("insert into auth.users(id) values($1) on conflict do nothing",[signupUser.id]);
        await db.query("insert into auth.sessions(id,user_id) values($1,$1) on conflict do nothing",[signupUser.id]);
        return send({access_token:signupToken,refresh_token:"signup-refresh",expires_in:sessionLifetime,token_type:"bearer",user:signupUser});
      }
      if (body.type === "recovery") {
        authStats.recoveryVerifications++;
        if (faults.recoveryExpired || !recoverySent.has(body.email) || body.token!==recoveryCode) return send({code:"otp_expired",message:"Invalid recovery code"},400);
        recoverySent.delete(body.email);recoveryRevoked=false;
        return send({access_token:recoveryToken,refresh_token:"local-recovery-refresh",expires_in:sessionLifetime,token_type:"bearer",user:recoveryUser});
      }
      if (!sent.has(body.email) || body.token !== code) {
        return send({ code: "otp_expired", message: "Invalid test code" }, 400);
      }
      const isHost = body.email === hostEmail;
      return send({
        access_token: isHost ? hostToken : accessToken,
        refresh_token: isHost ? "local-test-host-refresh" : "local-test-refresh",
        expires_in: sessionLifetime, token_type: "bearer", user: isHost ? host : user,
      });
    }
    if (url.pathname === "/auth/v1/token" && url.searchParams.get("grant_type") === "refresh_token"
      && body.refresh_token === "local-test-refresh" && !refreshes && !revoked) {
      refreshes += 1;
      return send({ access_token: nextAccessToken, refresh_token: "local-test-rotated-refresh", expires_in: sessionLifetime, token_type: "bearer", user });
    }
    if (signedIn && url.pathname === "/auth/v1/user") {
      if (request.method === "PUT") {
        assert.equal(signedIn.id,recoveryUser.id);
        if (faults.passwordUpdate) return send({code:"weak_password",message:"Password rejected"},422);
        passwords.set(signedIn.email,body.password);authStats.passwordUpdates++;
      }
      userReads += 1;
      return send(signedIn);
    }
    if (signedIn && url.pathname === "/auth/v1/logout" && ["local","global"].includes(url.searchParams.get("scope"))) {
      if (faults.logoutUnavailable) return send({message:"Fixture unavailable"},503);
      if (signedIn===recoveryUser) { recoveryRevoked=true;if(url.searchParams.get("scope")==="global") authStats.globalSignouts++; }
      else if(signedIn===host&&process.env.SPORTMAP_V3_UI==='1')faults.v3HostSignedOut=true;else if(signedIn!==signupUser) revoked = true;
      return send({});
    }
    if (url.pathname === "/functions/v1/sportmap-avatar" && (faults.mediaBytes || request.method==="GET")) {
      faults.mediaReads = (faults.mediaReads ?? 0) + 1;
      if (!signedIn || faults.mediaDenied) return send({},faults.mediaDenied || 401);
      if(!faults.mediaBytes){response.writeHead(204);response.end();return;}
      response.writeHead(200,{"Content-Type":"image/png"});response.end(faults.mediaBytes);return;
    }
    const rpcName = url.pathname.match(/^\/rest\/v1\/rpc\/([a-z_][a-z_0-9]*)$/)?.[1];
    if(!signedIn&&['sportmap_aa_capability','sportmap_search_capability'].includes(rpcName)){
      const row=await db.query('select public.'+rpcName+'() value');return send(row.rows[0].value);
    }
    if (signedIn && rpcName === "sportmap_account_access") {
      if (faults.accountAccess === "unavailable") return send({message:"Fixture unavailable"},503);
      if (faults.accountAccess === "restricted") return send(false);
    }
    if(rpcName&&faults.adminRpcCounts) faults.adminRpcCounts[rpcName]=(faults.adminRpcCounts[rpcName]??0)+1;
    if(["sportmap_admin_panel","sportmap_admin_list_v2","sportmap_admin_records_v2","sportmap_admin_overview_v2"].includes(rpcName)&&faults.adminPanelHold) await faults.adminPanelHold;
    if ((rpcName === "sportmap_my_player_profile" || rpcName === "sportmap_my_player_page" || rpcName === "sportmap_my_account_snapshot") && faults.profileHold) await faults.profileHold;
    if (signedIn && rpcName && Object.hasOwn(rpc, rpcName)) {
      if (rpcName === "sportmap_my_inbox_snapshot" && faults.inboxUnavailable) {
        return send({ code: "PGRST202", message: "Fallback for per-stream fault" }, 404);
      }
      if (rpcName === "sportmap_my_conversations" && faults.inboxUnavailable) {
        await faults.inboxUnavailable;
        return send({ code: "fixture_unavailable", message: "Unavailable" }, 503);
      }
      if(rpcName==='sportmap_save_discovery_profile_v5'&&faults.v3ProfileError)return send(faults.v3ProfileError,200);
      if(rpcName==='sportmap_save_discovery_profile_v5'&&faults.v3ProfileStatus)return send(faults.v3ProfileStatus,503);
      if (rpcName === "sportmap_answer_player_invite" && faults.answer) return send("unavailable");
      if (rpcName === "sportmap_my_player_details" || rpcName === "sportmap_my_player_details_v5"
        || (rpcName === "sportmap_my_account_snapshot" && (body.include_details || body.include_avatar))) detailsReads++;
      const { keys, list, jsonArrays = [] } = rpc[rpcName];
      const isSqlArray = key => Array.isArray(body[key]) && !jsonArrays.includes(key);
      // PostgREST casts JSON local time as text -> timestamp. postgres-js would
      // infer OID 1114 and serialize the string through new Date(), shifting it
      // by the runner OS timezone. Keep this fixture faithful to PostgREST.
      const placeholders = keys.map((key, index) => "$" + (index + 1) + (isSqlArray(key)
        ? (key === "days" ? "::integer[]" : "::text[]")
        : ["local_start", "new_local_start"].includes(key) ? "::text::timestamp" : "")).join(", ");
      let result;
      try { result = await rpcDatabase.begin(async (tx) => {
        await tx.unsafe("set local role authenticated");
        await tx.unsafe("select set_config('request.jwt.claim.sub', $1, true)", [signedIn.id]);
        await tx.unsafe("select set_config('request.jwt.claims', $1, true)", [JSON.stringify({sub:signedIn.id,session_id:signedIn.id,iat:now,amr:[{method:"otp",timestamp:now}]})]);
        // This socket fixture disables type introspection. Return the array as
        // JSON to match PostgREST rather than passing a raw PostgreSQL literal.
        const selection = list ? rpcName === "sportmap_my_player_profile"
          ? "city_id,visible,play_time,play_style,to_json(sports) as sports,private_area_note" : "*"
          : rpcName + "(" + placeholders + ") as value";
        const from = list ? " from public." + rpcName + "(" + placeholders + ")" : "";
        return { rows: await tx.unsafe("select " + selection + from, keys.map((key) => isSqlArray(key) ? "{" + body[key].map(value => JSON.stringify(value)).join(",") + "}" : key === "fee" ? body[key] ?? 0 : (["game_choices","sport_levels","sport_preferences","game_brief","sport_domains"].includes(key)) ? (body[key] ?? {}) : ["availability","domain_filter","game_domain","search_area","criteria","review"].includes(key) ? (body[key]??null) : key === "game_description" ? body[key] ?? "" : body[key])) };
      }); } catch(error) {
        if(error.code==='42501') return send({code:error.code,message:error.message},403);
        throw error;
      }
      if (rpcName === "sportmap_delete_my_account" && result.rows[0].value === "deleted") deletedUsers.add(signedIn.id);

      return send(list ? result.rows : result.rows[0].value);
    }
    if(rpcName?.startsWith('sportmap_admin_')||rpcName==='sportmap_claim_admin_invitation') return send({code:'42501',message:'Permission denied'},401);
    return send({ message: "Unexpected or unauthorized test request" }, 401);
  });
  providerUrl = await listen(provider);
  // The loopback provider serves HTTP. HTTPS to this endpoint exercises a transport failure without leaving the fixture.
  const geocoderUrl = v5Locations ? "https://" + new URL(providerUrl).host + "/search" : undefined;
  t.after(() => provider.close());

  const reservation = createServer();
  const origin = await listen(reservation);
  await new Promise((resolve, reject) => reservation.close((error) => error ? reject(error) : resolve()));
  const next = spawn(process.execPath, [
    fileURLToPath(new URL("../node_modules/next/dist/bin/next", import.meta.url)),
    "start", "--hostname", "127.0.0.1", "--port", new URL(origin).port,
  ], {
    cwd: fileURLToPath(new URL("../", import.meta.url)),
    env: {
      ...process.env,
      APP_ORIGIN: origin,
      SPORTMAP_PILOT: "true",
      DATABASE_URL: fixtureDatabaseUrl+"&max=1&max_pipeline=1",
      DISCOVERY_SOURCE: "database",
      DISCOVERY_WAITLIST_ENABLED: "true",
      SPORTMAP_AUTH_ENABLED: "true",
      SPORTMAP_AA_ENABLED:process.env.SPORTMAP_AA_UI==='1'?"true":"false",
      SPORTMAP_SESSION_LOCATIONS_ENABLED:v5Capability?"true":"false",
      SPORTMAP_GROUPS_ENABLED:v5Locations?"true":"false",
      SPORTMAP_DISCOVERY_V2_ENABLED:process.env.SPORTMAP_V2_UI==='1'?"true":"false",
      SPORTMAP_AVATAR_ENABLED: "true",
      ...(geocoderUrl ? { GEOCODER_PROVIDER: "nominatim", GEOCODER_NOMINATIM_SEARCH_URL: geocoderUrl } : {}),
      ...(mediaEnabled?{SPORTMAP_FINDER_AVATAR_ENABLED:'true'}:{}),
      SUPABASE_URL: providerUrl,
      SUPABASE_PUBLISHABLE_KEY: "sb_publishable_local_auth_test",
    },
    stdio: ["ignore", "pipe", "pipe"],
  });
  let output = "", workerRuntime;
  for (const stream of [next.stdout, next.stderr]) stream.on("data", (chunk) => { output += chunk; });
  t.after(async () => {
    if(workerRuntime)await workerRuntime.close();
    if (next.exitCode === null && next.signalCode === null) {
      next.kill("SIGKILL");
      await once(next, "exit");
    }
    await rpcDatabase.end({ timeout: 1 });
    await adminDatabase.end({ timeout: 1 });
    await databaseServer.stop();
    await engine.close();
  });

  const request = async (path, options = {}) => {
    const response = await fetch(origin + path, { redirect: "manual", ...options });
    if ((options.method ?? "GET") !== "GET" || response.status !== 200 || !response.headers.get("content-type")?.includes("text/html")) return response;
    const body = await response.text();
    // loading.tsx streams before an async auth check finishes. A browser follows
    // Next's explicit redirect meta; preserve the same destination assertions.
    const tag = body.match(/<meta\b[^>]*id="__next-page-redirect"[^>]*>/)?.[0];
    const destination = tag?.match(/content="[01];url=([^"]+)"/)?.[1]?.replaceAll("&amp;", "&");
    const headers = new Headers(response.headers);
    if (destination) {
      assert.ok(destination.startsWith("/") && !destination.startsWith("//"));
      headers.set("location", destination);
    }
    return new Response(body, { status: destination ? 307 : response.status, headers });
  };
  const startupDeadline=Date.now()+30_000;
  for (;;) {
    if (await request("/login",{signal:AbortSignal.timeout(3000)}).then((result) => result.status === 200, () => false)) break;
    assert.ok(Date.now()<startupDeadline && next.exitCode === null && next.signalCode === null, "Next server failed to start. Run pnpm build first.\n" + output);
    await setTimeout(100);
  }

  const securityPage = await request("/login", { headers: { "x-nonce": "untrusted" } });
  const policy = securityPage.headers.get("content-security-policy");
  const nonce = policy?.match(/'nonce-([^']+)'/)?.[1];
  assert.ok(nonce && nonce !== "untrusted" && policy.includes("'strict-dynamic'"));
  assert.ok(!policy.includes("'unsafe-eval'"));
  assert.equal(securityPage.headers.get("cache-control"), "private, no-store");
  const markup = await securityPage.text();
  const scripts = [...markup.matchAll(/<script\b[^>]*>/g)];
  assert.ok(scripts.length > 0 && scripts.every(([tag]) => tag.includes('nonce="' + nonce + '"')));
  assert.ok(!(await request("/login")).headers.get("content-security-policy")?.includes(nonce));

  const viewOnly = await request("/games/sample-football");
  assert.equal(viewOnly.status, 200);
  const viewOnlyHtml = await viewOnly.text();
  assert.ok(viewOnlyHtml.includes("Chưa nhận đăng ký"));
  assert.ok(viewOnlyHtml.includes("chưa có người phụ trách"));
  assert.ok(!viewOnlyHtml.includes('href="/games/sample-football/join"'));

  const privatePage = await request("/my-games");
  assert.equal(privatePage.status, 307);
  assert.equal(privatePage.headers.get("location"), "/login?next=%2Fmy-games");

  const createPage = await request("/games/new");
  assert.equal(createPage.status, 307);
  assert.equal(createPage.headers.get("location"), "/login?next=%2Fgames%2Fnew");

  const loginPath = "/login?next=%2F%2Foutside.example";
  const login = await request(loginPath);
  const fields = formFields(await login.text());
  fields.set("email", email);
  fields.set("password", password);
  const submit = (path, fields, headers = {}) => request(path, {
    method: "POST", headers: { origin, ...headers }, body: fields,
  });

  const guestAccount = await request("/account");
  assert.equal(guestAccount.status, 307);
  assert.equal(guestAccount.headers.get("location"), "/login?next=%2Faccount");

  const settings = await request("/settings");
  const settingsHtml = await settings.text();
  assert.match(settingsHtml, /data-theme="light"/);
  assert.match(settingsHtml, /href="\/login\?next=%2Faccount"/);
  const preference = formFields(settingsHtml);
  preference.set("theme", "invalid");
  assert.ok(!(await submit("/settings", preference)).headers.has("set-cookie"));
  preference.set("theme", "dark");
  assert.ok(!(await submit("/settings", preference, { origin: "https://outside.example" })).headers.has("set-cookie"));
  const dark = await submit("/settings", preference);
  assert.equal(dark.status, 303, output);
  assert.equal(dark.headers.get("location"), "/settings?saved=1");
  assert.match(dark.headers.get("set-cookie"), /^sportmap-theme=dark;/);
  const themed = await request("/login", { headers: { cookie: "sportmap-theme=dark" } });
  assert.equal(themed.status, 200, output);
  assert.match(await themed.text(), /data-theme="dark"/);
  assert.doesNotMatch(await (await request("/login")).text(), /data-theme="dark"/);

  const wrongOrigin = await submit(loginPath, fields, { origin: "https://outside.example" });
  assert.ok(!wrongOrigin.headers.has("set-cookie"));
  assert.equal(sent.size, 0);
  assert.equal(authStats.logins, 0);

  for (const address of [email,"outside@example.test"]) {
    fields.set("email", address);fields.set("password", "Wrong test password");
    const invalid = await submit(loginPath, fields);
    assert.equal(invalid.status,200,output);
    assert.ok(!invalid.headers.has("set-cookie"));
    assert.ok((await invalid.text()).includes("Email hoặc mật khẩu chưa đúng."));
  }
  for (const status of [429,503]) {
    faults.loginStatus=status;
    const failed=await submit(loginPath,fields);
    assert.ok(!failed.headers.has("set-cookie"));
    assert.ok((await failed.text()).includes(status===429?"Bạn đã thử nhiều lần.":"Chưa kết nối được dịch vụ đăng nhập."));
  }
  delete faults.loginStatus;
  fields.set("email",email);fields.set("password",password);
  faults.accountAccess = "unavailable";
  faults.logoutUnavailable = true;
  const accessFailed = await submit(loginPath, fields);
  assert.equal(accessFailed.status,200);
  assert.ok((await accessFailed.text()).includes("Chưa kết nối được dịch vụ đăng nhập."));
  const cleared = accessFailed.headers.getSetCookie().filter(cookie => /^sportmap-auth(?:\.\d+)?=/.test(cookie));
  assert.ok(cleared.length > 0 && cleared.every(cookie => /;\s*Max-Age=0/i.test(cookie)));
  delete faults.accountAccess;
  delete faults.logoutUnavailable;
  const valid = await submit(loginPath, fields);
  assert.equal(valid.status, 303, output);
  assert.equal(valid.headers.get("location"), "/my-games");
  const cookies = valid.headers.getSetCookie();
  const authCookies = cookies.filter(cookie => /^sportmap-auth(?:\.\d+)?=/.test(cookie));
  assert.ok(authCookies.length > 0);
  for (const cookie of authCookies) {
    assert.match(cookie, /;\s*HttpOnly/i);
    assert.match(cookie, /;\s*SameSite=Lax/i);
    assert.match(cookie, /;\s*Path=\//i);
  }
  const boundary = cookies.find(cookie => cookie.startsWith("sportmap-session-boundary="));
  assert.match(boundary, /^sportmap-session-boundary=[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12};/);
  assert.match(boundary, /;\s*SameSite=Lax/i);
  assert.match(boundary, /;\s*Path=\//i);
  assert.doesNotMatch(boundary, /;\s*HttpOnly/i);
  assert.equal(cookies.length, authCookies.length + 1);
  const session = cookies.map((cookie) => cookie.split(";")[0]).join("; ");
  const readsBefore = userReads;
  const signedIn = await request("/my-games", { headers: { cookie: session } });
  assert.equal(signedIn.status, 200, output);
  assert.match(signedIn.headers.get("cache-control"), /no-store/);
  const html = await signedIn.text();
  // The Proxy refreshes cookies, and the request verifies the user once.
  assert.equal(userReads - readsBefore, 1);
  assert.doesNotMatch(html, /local-test-refresh|sportmap-auth=/);
  assert.match(html, /href="\/account"/);
  assert.ok(!html.includes(email));
  faults.accountAccess = "restricted";
  assert.equal((await request("/players?sport=badminton",{headers:{cookie:session}})).headers.get("location"),"/account/restricted");
  delete faults.accountAccess;
  const account = await request("/account", { headers: { cookie: session } });
  assert.equal(account.status, 200, output);
  assert.match(account.headers.get("cache-control"), /no-store/);
  const accountHtml = await account.text();
  assert.ok(accountHtml.includes(email));
  assert.ok(!accountHtml.includes(hostEmail));
  assert.match(accountHtml, /href="\/settings"/);
  assert.equal((await request("/login?next=%2Faccount", { headers: { cookie: session } })).headers.get("location"), "/account");

  faults.mediaBytes=Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVQIHWP4z8DwHwAFgAI/ScLbtAAAAABJRU5ErkJggg==","base64");
  const image=await request("/api/profile/avatar",{headers:{cookie:session}});
  assert.equal(image.status,200);assert.match(image.headers.get("cache-control"),/private, no-cache.*must-revalidate/);
  const etag=image.headers.get("etag");assert.ok(etag);assert.match(image.headers.get("vary"),/Cookie/);
  const unchanged=await request("/api/profile/avatar",{headers:{cookie:session,"if-none-match":etag}});
  assert.equal(unchanged.status,304);assert.equal(faults.mediaReads,2,"conditional reads must call the permission processor again");
  faults.mediaDenied=403;
  const revokedImage=await request("/api/profile/avatar",{headers:{cookie:session,"if-none-match":etag}});
  assert.equal(revokedImage.status,403);assert.match(revokedImage.headers.get("cache-control"),/no-store/);
  assert.equal(faults.mediaReads,3);assert.equal((await request("/api/profile/avatar",{headers:{"if-none-match":etag}})).status,401);
  delete faults.mediaBytes;delete faults.mediaDenied;

  const hostLogin = "/login?next=%2Fgames%2Fnew";
  const hostFields = formFields(await (await request(hostLogin)).text());
  hostFields.set("email", hostEmail);
  hostFields.set("password", password);
  const hostSignedIn = await submit(hostLogin, hostFields);
  assert.equal(hostSignedIn.headers.get("location"), "/games/new");
  const hostCookie = hostSignedIn.headers.getSetCookie().map((cookie) => cookie.split(";")[0]).join("; ");
  const hostHeaders = { cookie: hostCookie };
  const playerHeaders = { cookie: session };
  if (v5Locations) {
    if (realPostgres) {
      next.kill("SIGTERM");
      await once(next, "exit");
      await db.exec("create role v5_local_reader login password 'local-fixture-only' in role sportmap_discovery_reader");
      const { startAAWorkerRuntime } = await import("./fixtures/aa-worker-runtime.mjs");
      workerRuntime = await startAAWorkerRuntime({ origin, providerUrl, databaseAddress: databaseServer.getServerConn(),
        databaseUsername: "v5_local_reader", geocoderUrl, onOutput: chunk => { output += chunk; } });
    }
    const { checkSessionLocations } = await import("./fixtures/v5-session-locations-browser.mjs");
    passwords.set(recoveryEmail, password);
    try {
      if (v5ReleaseSmoke) {
        const { runV5ReleaseSmoke } = await import("./qa/v5-release-smoke.mjs");
        const buildId = (await readFile(new URL("../.next/BUILD_ID", import.meta.url), "utf8")).trim();
        await db.query("insert into sportmap.moderators(user_id,country_code) values($1,'VN')", [recoveryUser.id]);
        const output = fileURLToPath(new URL("../../../.local/qa/v5/release-smoke-" + (realPostgres ? "workerd" : "next") + "/", import.meta.url));
        const result = await runV5ReleaseSmoke({
          target: "local", origin, supabaseUrl: providerUrl, buildId, publishableKey: "sb_publishable_local_auth_test",
          accounts: { host: { email: hostEmail, password }, player: { email, password }, moderator: { email: recoveryEmail, password } },
          meeting: { city: "ho-chi-minh-city", lng: 106.693, lat: 10.776 },
        }, "local", output);
        console.log(JSON.stringify(result));
        return;
      }
      await checkSessionLocations({ origin, db, hostId: host.id, playerId: user.id, partnerId: recoveryUser.id,
        hostEmail, email, partnerEmail: recoveryEmail, password, native: Boolean(realPostgres),
        setInboxUnavailable: wait => { faults.inboxUnavailable = wait; } });
    } catch (error) {
      throw new Error(error.message + "\nLocal server diagnostic: " + output.slice(-5000), { cause: error });
    } finally {
      passwords.delete(recoveryEmail);
    }
    return;
  }
  if(process.env.SPORTMAP_V4_COMPLETE_UI==='1'){const {checkUXV4Complete}=await import('./fixtures/ux-v4-complete-browser.mjs');await checkUXV4Complete({origin,db,hostId:host.id,playerId:user.id,hostEmail,email,password});return;}
  if(process.env.SPORTMAP_V4_UI==='1'){const {checkUXV4}=await import('./fixtures/ux-v4-browser.mjs');await checkUXV4({origin,db,hostId:host.id,playerId:user.id,hostEmail,password});return;}
  if(process.env.SPORTMAP_V3_UI==='1'){
    if(process.env.SPORTMAP_V3_FAILURES==='1'){
      const {checkV3Failures}=await import('./fixtures/ux-v3-failures-browser.mjs');await checkV3Failures({origin,db,hostId:host.id,hostEmail,password,faults});return;
    }
    if(process.env.SPORTMAP_V3_REVIEW==='1'){
      const {seedV2Examples}=await import('./fixtures/discovery-v2-browser.mjs');await seedV2Examples(db,host.id);
      const stopFile=fileURLToPath(new URL('../../../.local/qa/ux-v3/review-stop-'+process.pid,import.meta.url));
      await writeFile(new URL('../../../.local/qa/ux-v3/review-ready.json',import.meta.url),JSON.stringify({origin,synthetic:true,hosted:false,stopFile}));
      console.log('Local V3 review (synthetic only): '+origin+' ? sign in: '+hostEmail+' / '+password);
      await new Promise(resolve=>{
        const done=()=>{clearInterval(timer);process.off('SIGINT',done);process.off('SIGTERM',done);resolve();};
        const timer=setInterval(()=>{void access(stopFile).then(done,()=>{});},500);
        process.once('SIGINT',done);process.once('SIGTERM',done);t.signal.addEventListener('abort',done,{once:true});
      });return;
    }
    if(process.env.SPORTMAP_V3_WORKER_HTTP==='1'){
      assert.ok(realPostgres,'V3 Worker HTTP requires SPORTMAP_AA_WORKER=1');next.kill('SIGTERM');await once(next,'exit');
      await db.exec("create role v3_local_reader login password 'local-fixture-only' in role sportmap_discovery_reader");
      const {startAAWorkerRuntime}=await import('./fixtures/aa-worker-runtime.mjs');workerRuntime=await startAAWorkerRuntime({origin,providerUrl,databaseAddress:databaseServer.getServerConn(),databaseUsername:'v3_local_reader',onOutput:chunk=>{output+=chunk;}});
      const {checkUXV3WorkerHTTP}=await import('./fixtures/ux-v3-worker-http.mjs');await checkUXV3WorkerHTTP({origin,request,submit,formFields,hostHeaders,db,hostId:host.id});return;
    }
    const {checkUXV3}=await import('./fixtures/ux-v3-browser.mjs');await checkUXV3({origin,hostCookie,playerCookie:session,db,hostId:host.id,playerId:user.id,faults,hostEmail,password});return;
  }
  if(process.env.SPORTMAP_V3_BASELINE==='1'){
    const {captureV3Baseline}=await import('./fixtures/ux-v3-baseline.mjs');await captureV3Baseline({origin,hostCookie});return;
  }
  assert.equal((await request('/admin')).headers.get('location'),'/login?next=%2Fadmin');
  assert.ok((await (await request('/admin',{headers:playerHeaders})).text()).includes('Tài khoản này chưa có quyền quản trị.'));
  await db.query('insert into sportmap.administrators(user_id) values($1)',[host.id]);
  await db.query("insert into sportmap.moderators(user_id,country_code) values($1,'VN') on conflict do nothing",[host.id]);
  const adminPage=await request('/admin',{headers:hostHeaders});assert.equal(adminPage.status,200);
  assert.ok((await adminPage.text()).includes('Quản trị SportMap'));
  if(process.env.SPORTMAP_ADMIN_SMOKE==='1') {
    const {checkAdminUI}=await import('./fixtures/admin-browser.mjs');
    await checkAdminUI({origin,hostCookie,faults,db,hostId:host.id});
  }
  if(process.env.SPORTMAP_AA_BASELINE==='1') {
    const {captureAABaseline}=await import('./fixtures/aa-baseline.mjs');
    await captureAABaseline({origin,hostCookie});
  }
  if(process.env.SPORTMAP_LOCATION_SMOKE==='1') {
    const {checkAALocation}=await import('./fixtures/aa-location-browser.mjs');
    await checkAALocation({origin});
    assert.doesNotMatch(output,/106\.71234567|10\.81234567/,"Self GPS must not enter captured application stdout/stderr");
    if(process.env.SPORTMAP_LOCATION_ONLY==='1')return;
  }
  if(process.env.SPORTMAP_AA_UI==='1'){
    if(process.env.SPORTMAP_V2_UI==='1'){
      if(process.env.SPORTMAP_V2_RECORDING_ONLY==='1'){
        const {seedV2Examples}=await import('./fixtures/discovery-v2-browser.mjs');await seedV2Examples(db,host.id);
        const {recordDiscoveryV2}=await import('./fixtures/discovery-v2-recording.mjs');await recordDiscoveryV2({origin,hostCookie});return;
      }
      const {checkDiscoveryV2}=await import('./fixtures/discovery-v2-browser.mjs');await checkDiscoveryV2({origin,hostCookie,db,hostId:host.id});
      if(process.env.SPORTMAP_V2_QA==='1'){
        const {checkAAResponsive}=await import('./fixtures/aa-responsive-browser.mjs');await checkAAResponsive({origin,hostCookie});
        const {checkAANativeZoom}=await import('./fixtures/aa-native-zoom-browser.mjs');await checkAANativeZoom({origin,hostCookie});
        const {recordDiscoveryV2}=await import('./fixtures/discovery-v2-recording.mjs');await recordDiscoveryV2({origin,hostCookie});
      }
      return;
    }
    if(process.env.SPORTMAP_V2_BASELINE==='1'){
      const {captureDiscoveryV2Baseline}=await import('./fixtures/discovery-v2-baseline.mjs');await captureDiscoveryV2Baseline({origin,hostCookie,db});return;
    }
    if(process.env.SPORTMAP_AA_WORKER==='1'){
      next.kill('SIGTERM');await once(next,'exit');
      const {startAAWorkerRuntime}=await import('./fixtures/aa-worker-runtime.mjs');
      workerRuntime=await startAAWorkerRuntime({origin,providerUrl,databaseAddress:databaseServer.getServerConn(),onOutput:chunk=>{output+=chunk;}});
      console.log('AA Worker runtime ready: workerd local, Hyperdrive to isolated native PostgreSQL/PostGIS, existing synthetic Auth sessions.');
    }
    const {checkAAProfileDomain}=await import('./fixtures/aa-profile-browser.mjs');
    try{await checkAAProfileDomain({origin,hostCookie,playerCookie:session,db,hostId:host.id,playerId:user.id});}
    catch(error) {
      if (process.env.SPORTMAP_AA_WORKER === "1") {
        console.log("Worker fixture socket stats", databaseServer.getStats());
        const evidence = new URL("../../../.local/qa/aa/", import.meta.url);
        await mkdir(evidence, { recursive: true });
        await writeFile(new URL("worker-debug.log", evidence), output);
      }
      throw error;
    }
    if(process.env.SPORTMAP_AA_JOURNEYS==='1'){
      const {checkAAJourneys}=await import('./fixtures/aa-journeys-browser.mjs');await checkAAJourneys({origin,hostCookie,db,hostId:host.id});
    }
    if(process.env.SPORTMAP_AA_RESPONSIVE==='1'){
      const {checkAAResponsive}=await import('./fixtures/aa-responsive-browser.mjs');
      await checkAAResponsive({origin,hostCookie});
    }
    if(process.env.SPORTMAP_AA_NATIVE_ZOOM==='1'){
      const {checkAANativeZoom}=await import('./fixtures/aa-native-zoom-browser.mjs');await checkAANativeZoom({origin,hostCookie});
    }
    if(process.env.SPORTMAP_AA_WORKER==='1'){
      const area={mode:'bounds',bounds:{west:101.8,south:7.8,east:116,north:23.5}};
      const scan=body=>request('/api/discovery/games',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({area,sportId:'running',...body})});
      for(const body of [{time:{version:1,preset:'date',startDate:'9999-01-01',overnight:false}},{domain:{assessment:{sportId:'running',version:999},includeUnclassified:false}}]){
        const rejected=await scan(body);assert.equal(rejected.status,400);assert.deepEqual(await rejected.json(),body.time?{error:'invalid_search',reason:'invalid_time'}:{error:'invalid_search'});assert.ok(rejected.headers.get('cache-control').includes('no-store'));
      }
      const valid=await scan({time:{version:1,preset:'tomorrow',overnight:false}});assert.equal(valid.status,200);assert.ok((await valid.json()).results.some(row=>row.game.assessment?.sportId==='running'&&row.game.assessment.metrics.paceMin===330));
      const profileId=(await db.query('select id from sportmap.player_profiles where user_id=$1',[host.id])).rows[0].id;
      const profilePath = "/players/" + profileId;
      const guest = await request(profilePath);
      assert.equal(guest.status, 307);
      const login = new URL(guest.headers.get("location"), origin);
      assert.equal(login.origin, origin);
      assert.equal(login.pathname, "/login");
      assert.equal(login.searchParams.get("next"), profilePath);
      assert.match(guest.headers.get("cache-control"), /no-store/);
      await writeFile(new URL('../../../.local/qa/aa/worker-runtime-results.json',import.meta.url),JSON.stringify({runtime:'OpenNext Worker through wrangler dev --local / native workerd',database:'Hyperdrive local binding to a new isolated PostgreSQL 17/PostGIS Docker cluster',auth:'Synthetic sessions prepared in existing Next HTTP fixture; AA browser/HTTP checks then run against the Worker on the same loopback origin.',remote:false,protection:'Unchanged sample rate limits, CSP, Auth, app/RPC guards. No pilot credentials or hosted resources.',checks:['Chrome and WebKit: new public profile save/error preservation/weekly hours','Field errors: nickname, sport-specific domain, availability; summary reveals/focuses control inside viewport and preserves input','Empty discovery state: exactly one remove-level action; resulting query has no domain filter','Nine sport forms and running creation/pace roundtrip','Two member contexts: public projection/no-store/no private fields, stale grant and hide','Unsaved Link/Back/Forward/multi-entry guard','Worker HTTP: invalid horizon/domain rejected with no-store; valid quantitative tomorrow query returns actual created game','Guest public-profile route redirects to login'],backend:databaseServer.getStats().backend},null,2));
      console.log('AA Worker runtime browser/HTTP passed; protection intact and no hosted resources.');
    }
    return;
  }

  const newGame = await request("/games/new", { headers: hostHeaders });
  assert.equal(newGame.status, 200, output);
  const game = formFields(await newGame.text());
  const gameId = "game-" + game.get("request_id");
  const [{ start }] = (await db.query(`
    select to_char((now() + interval '1 day') at time zone 'Asia/Ho_Chi_Minh', 'YYYY-MM-DD"T"HH24:MI') as start
  `)).rows;
  game.set("target_sport_id", "badminton");
  game.set("target_venue_id", "sample-venue-ha-noi");
  game.set("local_start", start);
  game.set("slots", "1");
  game.set("game_level", "advanced");
  assert.ok(!game.has("fee"));
  game.set("choice-format", "doubles");
  game.set("choice-style", "social");
  game.set("description", "Gặp nhau tại sân số 2. <img src=x onerror=alert(1)>");
  const created = await submit("/games/new", game, hostHeaders);
  assert.equal(created.status, 303, output);
  assert.equal(created.headers.get("location"), "/games/"+gameId+"?created=1");

  if (process.env.SPORTMAP_SCROLLBAR_SMOKE === "1") {
    const { checkScrollbarStability } = await import("./fixtures/scrollbar-stability-browser.mjs");
    await checkScrollbarStability({ origin, cookie: hostCookie, faults });
  }
  if (process.env.SPORTMAP_RESPONSIVE_SMOKE === "1") {
    const { checkResponsive } = await import("./fixtures/responsive-browser.mjs");
    await checkResponsive({ origin, cookie: hostCookie, playerCookie: session, db, hostId: host.id, gameId });
  }
  if (process.env.SPORTMAP_MANUAL_UI === "1") {
    const ready = new URL("../../../.local/qa/ux-review/manual-ready.json", import.meta.url);
    const stop = new URL("../../../.local/qa/ux-review/manual-stop", import.meta.url);
    await writeFile(ready, JSON.stringify({ origin, gameId }));
    console.log("Manual UI fixture ready at " + origin);
    for (;;) { try { await access(stop); break; } catch { await setTimeout(500); } }
    return;
  }

  if (process.env.SPORTMAP_BROWSER_SMOKE === "1") {
    const { checkNavigationFeedback } = await import("./fixtures/navigation-feedback-browser.mjs");
    await checkNavigationFeedback({ origin, cookie: hostCookie, faults });
    const { checkDirectChat } = await import("./fixtures/direct-chat-browser.mjs");
    await checkDirectChat({ origin, db, gameId, playerId: user.id, hostId: host.id, playerCookie: session, hostCookie });
  }

  const scan = (level = "advanced") => request("/api/discovery/games", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ area: { mode: "radius", center: { lng: 105.824, lat: 21.031 }, radiusKm: 3 }, level }),
  });
  const findPlace = (query) => request("/api/discovery/places", {
    method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(query),
  });
  const matchingPlace = await findPlace("SAN mau Thao Dien");
  assert.equal(matchingPlace.status, 200, output);
  assert.equal(matchingPlace.headers.get("cache-control"), "no-store");
  const { places } = await matchingPlace.json();
  assert.ok(places.some(place => place.id === "venue:sample-thao-dien"));
  assert.deepEqual(Object.keys(places[0]).sort(), ["cityId", "id", "label", "point"]);
  assert.equal(places.find(place=>place.id==='venue:sample-thao-dien').cityId,'ho-chi-minh-city');
  assert.equal((await findPlace("x".repeat(1100))).status, 400);
  assert.equal((await findPlace("a b c d e f g h i")).status, 400);

  const discovered = await scan();
  assert.equal(discovered.status, 200, output);
  const publicJson = await discovered.text();
  const gameResult = JSON.parse(publicJson).results.find(({ game }) => game.id === gameId)?.game;
  assert.equal(gameResult?.venue.city, "Hà Nội");
  assert.equal(gameResult?.openSlots, 1);
  assert.equal(gameResult?.level, "advanced");
  const otherLevel = await scan("competitive");
  assert.equal(otherLevel.status, 200, output);
  const otherResults = (await otherLevel.json()).results;
  assert.ok(!otherResults.some(({ game }) => game.id === gameId));
  assert.ok(otherResults.some(({ game }) => game.id === "sample-ha-noi" && game.level === "all"));
  assert.ok(gameResult.choices.some(({ value }) => value.vi === "Đánh đôi"));
  assert.ok(!Object.hasOwn(gameResult, "feeMinor"));
  for (const privateValue of [host.id, host.email, user.id, user.email]) assert.ok(!publicJson.includes(privateValue));

  const detailsPath = "/games/" + gameId;
  const details = await request(detailsPath);
  assert.equal(details.status, 200);
  const fromInbox = await request(detailsPath + "?from=inbox");
  const fromInboxHtml = await fromInbox.text();
  assert.match(fromInboxHtml, /href="\/notifications"[^>]*class="page-back"|class="page-back"[^>]*href="\/notifications"/);
  assert.match(fromInboxHtml, /<a\b(?=[^>]*\bdata-section="inbox")(?=[^>]*\baria-current="location")(?=[^>]*\baria-label="Hộp thư")[^>]*>/);
  assert.match(fromInboxHtml, /\/games\/[^/"]+\/join\?from=inbox/);
  const shareResponse = await request(detailsPath + "?from=inbox", { headers: { "user-agent": "facebookexternalhit/1.1" } });
  const shareHead = (await shareResponse.text()).split("</head>")[0];
  assert.ok(shareHead.includes(`property="og:url" content="${origin}${detailsPath}"`));
  assert.ok(shareHead.includes(`property="og:image" content="${origin}/share-game.png"`));
  assert.match(shareHead, /property="og:title" content="Kèo Cầu lông · SportMap"/);
  assert.doesNotMatch(shareHead, /Gặp nhau tại sân số 2|host@example.test|player@example.test|from=inbox/);
  const sharePoster = await request("/share-game.png");
  assert.equal(sharePoster.headers.get("content-type"), "image/png");
  const posterBytes = Buffer.from(await sharePoster.arrayBuffer());
  assert.equal(posterBytes.readUInt32BE(16), 1200);
  assert.equal(posterBytes.readUInt32BE(20), 630);
  const contextualJoin = await request(detailsPath + "/join?from=inbox");
  assert.equal(contextualJoin.status, 307);
  assert.equal(new URL(contextualJoin.headers.get("location"), origin).searchParams.get("next"), detailsPath + "/join?from=inbox");
  await db.exec(`
    insert into sportmap.venues (id, city_id, name, area, point, is_public)
    select 'qa-empty-court', city_id, 'Sân thử không có kèo', area, point, true
    from sportmap.venues where id = 'sample-venue-ha-noi';
    insert into sportmap.venue_sports (venue_id, sport_id) values ('qa-empty-court', 'badminton');
  `);
  const scanVenues = (query) => request("/api/discovery/venues", {
    method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(query),
  });
  const area = { mode: "radius", center: { lng: 105.824, lat: 21.031 }, radiusKm: 1 };
  const venueScan = await scanVenues({ area, sportId: "badminton" });
  assert.equal(venueScan.status, 200);
  assert.equal(venueScan.headers.get("cache-control"), "no-store");
  assert.ok((await venueScan.json()).results.some(({ venue }) => venue.id === "qa-empty-court"));
  assert.equal((await scanVenues({ area, hours: 24 })).status, 400);
  for (const venueId of ["", "a".repeat(161), "unsafe\u0000id", 42]) {
    const invalid = await request("/api/discovery/games", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ area, venueId }) });
    assert.equal(invalid.status, 400);
    assert.equal((await invalid.json()).error, "invalid_search");
  }
  await db.exec(`
    insert into sportmap.venues(id,city_id,name,area,point,is_public)
    select 'qa-page-court-'||i,city_id,'Sân thử phân trang '||i,area,point,true
    from sportmap.venues cross join generate_series(1,57) i where id='sample-venue-ha-noi';
    insert into sportmap.venue_sports(venue_id,sport_id)
    select id,'swimming' from sportmap.venues where id like 'qa-page-court-%';
    insert into sportmap.games(id,sport_id,venue_id,title_vi,title_en,starts_at,open_slots,level,fee_minor,status)
    select 'qa-page-game-'||i,'swimming','qa-page-court-'||i,'Kèo thử phân trang '||i,'Paging fixture '||i,
      date_trunc('second',now())+interval '1 hour'+(i%3)*interval '1 microsecond',1,'all',0,'open'
    from generate_series(1,57) i;
  `);
  try {
    const filters = { area, sportId: "swimming" };
    const scanGamesPage = (query) => request("/api/discovery/games", {
      method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(query),
    });
    for (const [load, id] of [[scanGamesPage, (row) => row.game.id], [scanVenues, (row) => row.venue.id]]) {
      const firstResponse = await load(filters);
      assert.equal(firstResponse.status, 200, output);
      const first = await firstResponse.json();
      assert.equal(first.results.length, 50);
      assert.equal(first.hasMore, true);
      assert.ok(first.nextCursor);
      const secondResponse = await load({ ...filters, cursor: first.nextCursor });
      assert.equal(secondResponse.status, 200, output);
      const second = await secondResponse.json();
      assert.equal(second.hasMore, false);
      assert.equal(second.nextCursor, undefined);
      const ids = [...first.results, ...second.results].map(id);
      assert.equal(ids.filter((key) => key.startsWith("qa-page-")).length, 57);
      assert.equal(new Set(ids).size, ids.length);
      const invalid = await load({ ...filters, sportId: "tennis", cursor: first.nextCursor });
      assert.equal(invalid.status, 400);
      assert.equal((await invalid.json()).error, "invalid_cursor");
    }
    if (process.env.SPORTMAP_PAGING_SMOKE === "1") {
      const { checkDiscoveryRecovery } = await import("./fixtures/discovery-recovery-browser.mjs");
      await checkDiscoveryRecovery({ origin });
      const { checkDiscoveryPagination } = await import("./fixtures/discovery-pages-browser.mjs");
      await checkDiscoveryPagination({ origin, cookie: hostCookie });
    }
  } finally {
    await db.exec(`
      delete from sportmap.games where id like 'qa-page-game-%';
      delete from sportmap.venue_sports where venue_id like 'qa-page-court-%';
      delete from sportmap.venues where id like 'qa-page-court-%';
    `);
  }
  await db.query(`
    insert into sportmap.games (id, sport_id, venue_id, title_vi, title_en, starts_at, open_slots, level, fee_minor, status, host_user_id)
    values ('qa-full-court', 'badminton', 'sample-venue-ha-noi', 'Kèo thử có hàng chờ', 'QA waitlist',
      now() + interval '2 hours', 0, 'all', 0, 'open', $1)
  `, [host.id]);
  const waitlistScan = await request("/api/discovery/games", {
    method: "POST", headers: { "content-type": "application/json" },
    body: JSON.stringify({ area, sportId: "badminton", waitlistOnly: true }),
  });
  assert.equal(waitlistScan.status, 200);
  assert.deepEqual((await waitlistScan.json()).results.map(({ game }) => [game.id, game.openSlots]), [["qa-full-court", 0]]);
  if (process.env.SPORTMAP_BROWSER_SMOKE === "1") {
    const { checkNavigation } = await import("./fixtures/navigation-browser.mjs");
    // The header only requests an image when the account has an active avatar.
    // Keep the 404 fallback check by supplying an avatar whose fetch will fail.
    const avatarRequest = crypto.randomUUID();
    await db.query("insert into sportmap.avatar_uploads(owner_id,request_id,digest,state) values ($1,$2,$3,'active')",
      [host.id,avatarRequest,"e".repeat(64)]);
    try { await checkNavigation({ origin, gameId, hostCookie, email, password }); }
    catch (error) { throw new Error(error.message + "\nLocal server diagnostic: " + output.slice(-5000), { cause: error }); }
    finally { await db.query("delete from sportmap.avatar_uploads where request_id=$1",[avatarRequest]); }
  }
  const detailsHtml = await details.text();
  assert.ok(detailsHtml.includes("Đang nhận người chơi") && detailsHtml.includes("Hà Nội"));
  assert.ok(detailsHtml.includes('href="' + detailsPath + '/join"'));
  assert.ok(!detailsHtml.includes(host.email) && !detailsHtml.includes(host.id));
  assert.ok(detailsHtml.includes("Đánh đôi") && detailsHtml.includes("Giao lưu"));
  assert.ok(detailsHtml.includes("Gặp nhau tại sân số 2."));
  assert.ok(detailsHtml.includes("&lt;img src=x onerror=alert(1)&gt;"));
  assert.ok(!detailsHtml.includes("<img src=x onerror=alert(1)>"));
  const calendar = await request(detailsPath + "/calendar.ics");
  assert.equal(calendar.status, 200, output);
  assert.match(calendar.headers.get("content-type"), /text\/calendar/);
  const calendarText = await calendar.text();
  assert.match(calendarText, /BEGIN:VEVENT/);
  assert.ok(calendarText.includes("UID:" + gameId + "@sportmap"));
  for (const value of [user.id, host.id, user.email, host.email]) assert.ok(!calendarText.includes(value));
  assert.equal((await request("/games/private-game/calendar.ics")).status,404);
  const legacyProfile = await request("/players/profile?from=players",{headers:hostHeaders});
  assert.equal(legacyProfile.status,307);assert.equal(legacyProfile.headers.get("location"),"/account/edit?from=players");
  const detailsBefore = detailsReads;
  const profilePage = await request("/account/edit",{headers:hostHeaders});
  assert.equal(profilePage.status,200,output);
  const profileHtml = await profilePage.text();
  assert.equal(detailsReads - detailsBefore, 1, "The profile uses one full details RPC");
  assert.ok(profileHtml.includes("Tỉnh/thành trong danh mục") && profileHtml.includes("Chưa chọn ô muốn chơi"));
  for (const mode of ["hidden","area","profile"]) {
    assert.ok(profileHtml.includes('name="discovery_mode" value="' + mode + '"') || profileHtml.includes('value="' + mode + '"'));
  }
  const profile = formFields(profileHtml);
  profile.set("city","ho-chi-minh-city");
  profile.set("play_cell","v1:14335:4789");
  profile.set("time","weekend");
  profile.set("style","social");
  profile.set("sports","badminton");
  profile.set("level-badminton","beginner");
  profile.set("address","Private address in HTTP test");
  profile.set("nickname","Bạn thử");
  profile.set("bio","Thích chơi cầu lông");
  profile.set("discovery_mode","area");
  const withoutArea = new FormData();
  for (const [key,value] of profile) withoutArea.append(key,value);
  withoutArea.set("play_cell","");
  const invalidArea = await submit("/account/edit",withoutArea,hostHeaders);
  assert.equal(invalidArea.status,200,output);
  const invalidAreaHtml=await invalidArea.text();
  assert.ok(invalidAreaHtml.includes("Chưa lưu. Sửa các mục")&&invalidAreaHtml.includes('profile-field-target_cell'));
  const profileSaved = await submit("/account/edit",profile,hostHeaders);
  assert.equal(profileSaved.status,303,output);
  const radarPath = "/players";
  const radarPage = await request(radarPath, { headers: hostHeaders });
  assert.equal(radarPage.status, 200, output);
  const radarForm = formFields(await radarPage.text(), form => form.includes('value="start"') && form.includes("Bật trong 20 phút"));
  radarForm.set("operation", "start");
  radarForm.set("sport", "badminton");
  const activated = await submit(radarPath, radarForm, hostHeaders);
  assert.equal(activated.status, 200, output);
  assert.ok((await activated.text()).includes("Radar đang bật"));
  const activePage = await request(radarPath, { headers: hostHeaders });
  const scanForm = formFields(await activePage.text(), form => form.includes('value="scan"') && form.includes('value="stop"'));
  scanForm.set("operation", "scan");
  const scanned = await submit(radarPath, scanForm, hostHeaders);
  assert.equal(scanned.status, 200, output);
  assert.ok((await scanned.text()).includes("Chưa có đủ nhóm rảnh"));
  scanForm.set("operation", "stop");
  const stopped = await submit(radarPath, scanForm, hostHeaders);
  assert.equal(stopped.status, 200, output);
  assert.ok((await stopped.text()).includes("Radar đã tắt"));

  const profileReloaded = await (await request("/account/edit",{headers:hostHeaders})).text();
  assert.match(profileReloaded, /<input[^>]*(?=[^>]*name="discovery_mode")(?=[^>]*value="area")(?=[^>]*checked="")[^>]*>/);
  assert.ok(profileReloaded.includes("Bạn thử"));
  assert.ok(profileReloaded.includes("Thích chơi cầu lông"));
  assert.ok(profileReloaded.includes("Đã chọn vùng chơi khoảng 2 km"));
  assert.equal((await db.query("select play_cell from sportmap.player_profiles where user_id=$1",[host.id])).rows[0].play_cell,"v1:14335:4789");
  await db.exec("update sportmap.countries set core_features_enabled=false where code='VN'");
  const basicProfile = await request("/account/edit",{headers:hostHeaders});
  assert.equal(basicProfile.status,200,output);
  const basicHtml = await basicProfile.text();
  assert.ok(!basicHtml.includes('name="bio"'));
  const basicForm = formFields(basicHtml);
  basicForm.set("city","ho-chi-minh-city");
  basicForm.set("discovery_mode","hidden");
  basicForm.set("time","weekend");
  basicForm.set("style","social");
  basicForm.set("sports","badminton");
  basicForm.set("address","");
  assert.equal((await submit("/account/edit",basicForm,hostHeaders)).status,303,output);
  await db.exec("update sportmap.countries set core_features_enabled=true where code='VN'");

  const intentPage = await request("/intents",{headers:hostHeaders});
  assert.equal(intentPage.status,200,output);
  const intentForm = formFields(await intentPage.text(),form=>form.includes('name="requestId"'));
  const intentId = intentForm.get("requestId");
  intentForm.set("sport","badminton");
  intentForm.set("city","ho-chi-minh-city");
  intentForm.set("time","weekend");
  intentForm.set("description","Muốn chơi giao lưu cuối tuần.");
  assert.equal((await submit("/intents",intentForm,hostHeaders)).status,303,output);
  const myIntentsPath = "/intents?city=ho-chi-minh-city&sport=badminton&mine=1";
  const myIntents = await request(myIntentsPath,{headers:hostHeaders});
  assert.equal(myIntents.status,200,output);
  const intentEdit = formFields(await myIntents.text(),form=>form.includes(intentId)&&form.includes('value="edit"'));
  intentEdit.set("operation","edit");
  intentEdit.set("description","Muốn tập đôi tối cuối tuần.");
  intentEdit.set("time","weekend");
  assert.equal((await submit("/intents",intentEdit,hostHeaders)).headers.get("location"),myIntentsPath+"&saved=1");
  await db.query("update sportmap.play_intents set expires_at=now()+interval '1 day' where id=$1",[intentId]);
  const expiring = await (await request(myIntentsPath,{headers:hostHeaders})).text();
  assert.ok(expiring.includes("Muốn tập đôi tối cuối tuần."));
  const extend = formFields(expiring,form=>form.includes(intentId)&&form.includes('value="extend"'));
  extend.set("operation","extend");
  assert.equal((await submit("/intents",extend,hostHeaders)).headers.get("location"),myIntentsPath+"&saved=1");
  assert.ok(!(await (await request(myIntentsPath,{headers:hostHeaders})).text()).includes('value="extend"'));
  const interest = formFields(await (await request("/intents",{headers:playerHeaders})).text(),form=>form.includes(intentId));
  interest.set("operation","interest");
  assert.equal((await submit("/intents",interest,playerHeaders)).status,303,output);
  const conversion = formFields(await (await request("/intents",{headers:hostHeaders})).text(),form=>form.includes(intentId)&&form.includes('value="convert"'));
  conversion.set("game",gameId);
  assert.equal((await submit("/intents",conversion,hostHeaders)).status,303,output);
  const newNotices = await (await request("/notifications",{headers:playerHeaders})).text();
  assert.ok(newNotices.includes("Lời rủ bạn quan tâm đã được chốt thành kèo."));

  const preferencesPage = await request("/settings",{headers:playerHeaders});
  assert.equal(preferencesPage.status,200,output);
  const preferences = formFields(await preferencesPage.text(),form=>form.includes('name="reminders"'));
  preferences.delete("reminders");
  preferences.delete("messages");
  assert.equal((await submit("/settings",preferences,playerHeaders)).status,303,output);

  const chatPath = detailsPath + "/chat";
  const guestChat = await request(chatPath);
  assert.equal(guestChat.status, 307);
  assert.equal(new URL(guestChat.headers.get("location"), origin).searchParams.get("next"), chatPath);
  const deniedChat = await request(chatPath, { headers: playerHeaders });
  assert.ok((await deniedChat.text()).includes("Bạn chưa có quyền vào chat kèo này."));
  const joinPath = detailsPath + "/join";
  const guestJoin = await request(joinPath);
  assert.equal(guestJoin.status, 307);
  assert.equal(new URL(guestJoin.headers.get("location"), origin).searchParams.get("next"), joinPath);
  const organizerJoin = await request(joinPath, { headers: hostHeaders });
  const organizerHtml = await organizerJoin.text();
  assert.equal(organizerJoin.status, 200);
  assert.ok(organizerHtml.includes("Bạn là chủ kèo."));
  assert.ok(!organizerHtml.includes("Gửi yêu cầu xin suất"));
  const join = await request(joinPath, { headers: playerHeaders });
  assert.equal(join.status, 200, output);
  const joinFields = formFields(await join.text());
  joinFields.set("operation", "request");
  assert.match(await (await submit(joinPath, joinFields, playerHeaders)).text(), /Đang chờ chủ kèo duyệt/);

  const queue = await request("/my-games", { headers: hostHeaders });
  const queueHtml = await queue.text();
  assert.equal(queue.status, 200, output);
  assert.ok(queueHtml.includes('name="playerId"'), output + "\n" + queueHtml.slice(0, 3300));
  const approval = formFields(queueHtml, (form) => form.includes('name="playerId"'));
  approval.set("operation", "approve");
  const forged = await submit("/my-games", approval, playerHeaders);
  assert.equal(forged.status, 200);
  assert.ok((await forged.text()).includes('{"status":"forbidden"}'));
  const approved = await submit("/my-games", approval, hostHeaders);
  assert.match(await approved.text(), /Đã có suất/);
  const privateGame = await request("/my-games", { headers: playerHeaders });
  const privateHtml = await privateGame.text();
  assert.match(privateHtml, /Đã có suất/);
  assert.ok(privateHtml.includes('href="' + chatPath + '?from=activity"'));
  const hostChat = await request(chatPath, { headers: hostHeaders });
  assert.equal(hostChat.status, 200, output);
  const compose = formFields(await hostChat.text(), form => form.includes('name="requestId"'));
  compose.set("message", "Hẹn tại sân. <script>alert(1)</script>");
  const sentChat = await submit(chatPath, compose, hostHeaders);
  assert.equal(sentChat.status, 200, output);
  assert.ok((await sentChat.text()).includes('"saved"'));
  await submit(chatPath, compose, hostHeaders);
  const history = await request(chatPath + "?before=1", { headers: playerHeaders });
  assert.equal(history.status,200,output);
  const historyHtml = await history.text();
  assert.ok(historyHtml.includes("Về tin mới nhất") && historyHtml.includes("Không còn tin nhắn cũ có thể xem"));
  assert.ok(!historyHtml.includes('name="message"'));
  assert.equal((await request(chatPath + "?before=9223372036854775808", { headers: playerHeaders })).status,404);

  const memberChat = await request(chatPath, { headers: playerHeaders });
  const memberChatHtml = await memberChat.text();
  assert.ok(memberChatHtml.includes("&lt;script&gt;alert(1)&lt;/script&gt;"));
  assert.ok(!memberChatHtml.includes("<script>alert(1)</script>"));
  const abuse = formFields(memberChatHtml, form => form.includes('value="game_message"'));
  abuse.set("reason", "spam");
  const reported = await submit(chatPath, abuse, playerHeaders);
  assert.equal(reported.status, 200, output);
  assert.ok((await reported.text()).includes('"saved"'));
  const [{ count: chatCount }] = (await db.query("select count(*)::int as count from sportmap.game_messages where game_id = $1", [gameId])).rows;
  assert.equal(chatCount, 1);
  const [{ count: reportCount }] = (await db.query("select count(*)::int as count from sportmap.safety_reports where reporter_id = $1", [user.id])).rows;
  assert.equal(reportCount, 1);
  await db.query("insert into sportmap.moderators (user_id,country_code) values ($1,'VN') on conflict do nothing",[host.id]);
  assert.equal((await request("/moderation",{headers:playerHeaders})).status,404);
  const moderationPage = await request("/moderation",{headers:hostHeaders});
  assert.equal(moderationPage.status,200,output);
  const moderationHtml = await moderationPage.text();
  assert.ok(!moderationHtml.includes(user.email));
  const resolution = formFields(moderationHtml,form=>form.includes('name="report"'));
  resolution.set("decision","reviewed");
  assert.equal((await submit("/moderation",resolution,hostHeaders)).status,303,output);

  assert.ok(!(await (await scan()).json()).results.some(({ game }) => game.id === gameId));
  const full = await request(detailsPath);
  assert.equal(full.status, 200);
  const fullHtml = await full.text();
  assert.ok(fullHtml.includes("Kèo đã đủ người") && fullHtml.includes("Vào danh sách chờ"));
  const fullJoin = await request(joinPath);
  assert.equal(new URL(fullJoin.headers.get("location"), origin).searchParams.get("next"), joinPath);

  const editPath = detailsPath + "/edit";
  assert.equal((await request(editPath, { headers: playerHeaders })).status, 404);
  const editPage = await request(editPath, { headers: hostHeaders });
  assert.equal(editPage.status, 200);
  const edit = formFields(await editPage.text());
  edit.set("target_venue_id", "sample-venue-ha-noi");
  edit.set("local_start", new Date(Date.parse(start + "Z") + 3600_000).toISOString().slice(0, 16));
  assert.ok(!edit.has("fee"));
  edit.set("confirm", "on");
  const editResponse = await submit(editPath, edit, hostHeaders);
  assert.equal(editResponse.status, 303, output);
  assert.equal(editResponse.headers.get("location"), "/my-games?rescheduled=1");
  const staleForm = formFields(privateHtml, (form) => form.includes(gameId));
  staleForm.set("operation", "withdraw");
  const staleResponse = await submit("/my-games", staleForm, playerHeaders);
  assert.ok((await staleResponse.text()).includes('"status":"stale"'));
  const changed = await (await request("/my-games", { headers: playerHeaders })).text();
  assert.ok(changed.includes("Bạn cần xác nhận lại để giữ suất."));
  const changedInbox = await (await request("/notifications", { headers: playerHeaders })).text();
  assert.ok(changedInbox.includes(`href="/my-games#slot-${gameId}"`));
  assert.ok(changed.includes(`id="slot-${gameId}"`));
  const chatAfterMove = await (await request(chatPath, { headers: playerHeaders })).text();
  assert.ok(chatAfterMove.includes("Bạn chưa có quyền vào chat kèo này."));
  assert.ok(!chatAfterMove.includes("Hẹn tại sân."));
  const reconfirm = formFields(changed, (form) => form.includes(gameId) && form.includes('value="reconfirm"'));
  reconfirm.set("operation", "reconfirm");
  const reconfirmed = await submit("/my-games", reconfirm, playerHeaders);
  assert.ok((await reconfirmed.text()).includes("Đã có suất."));
  const afterEdit = await (await request("/my-games", { headers: playerHeaders })).text();
  const withdraw = formFields(afterEdit, (form) => form.includes(gameId));
  withdraw.set("operation", "withdraw");
  assert.match(await (await submit("/my-games", withdraw, playerHeaders)).text(), /Đã rút/);
  assert.ok((await (await scan()).json()).results.some(({ game }) => game.id === gameId && game.openSlots === 1));

  const freshJoin = formFields(await (await request(joinPath, { headers: playerHeaders })).text());
  freshJoin.set("operation", "request");
  await submit(joinPath, freshJoin, playerHeaders);

  const hosted = await request("/my-games", { headers: hostHeaders });
  const cancel = formFields(await hosted.text(), (form) => form.includes(gameId) && form.includes('name="confirm"'));
  cancel.set("reason", "weather");
  const unconfirmed = await submit("/my-games", cancel, hostHeaders);
  assert.ok((await unconfirmed.text()).includes("Chọn lý do và đánh dấu xác nhận hủy."));
  cancel.set("confirm", "on");
  const unauthorized = await submit("/my-games", cancel, playerHeaders);
  assert.ok((await unauthorized.text()).includes('[2,["forbidden"'));
  assert.ok((await (await scan()).json()).results.some(({ game }) => game.id === gameId));
  const cancelled = await submit("/my-games", cancel, hostHeaders);
  assert.equal(cancelled.status, 200);
  assert.ok((await cancelled.text()).includes("Kèo đã hủy"));
  assert.ok(!(await (await scan()).json()).results.some(({ game }) => game.id === gameId));
  const shared = await request(detailsPath);
  assert.equal(shared.status, 200);
  assert.ok((await shared.text()).includes("Thời tiết"));
  const playerAfterCancel = await request("/my-games", { headers: playerHeaders });
  assert.ok((await playerAfterCancel.text()).includes("Kèo đã hủy."));
  assert.equal((await request(joinPath)).headers.get("location"), detailsPath);

  const waitlistGame = "sample-pickleball";
  if (process.env.SPORTMAP_BROWSER_SMOKE === "1") {
    const { checkPendingActions } = await import("./fixtures/p0-actions-browser.mjs");
    await checkPendingActions({ origin, cookie: hostCookie, db, hostId: host.id, gameId, faults });
  }
  if (process.env.SPORTMAP_BROWSER_SMOKE === "1") {
    const { checkPairOnlyRefresh } = await import("./fixtures/p0-offer-browser.mjs");
    await checkPairOnlyRefresh({ origin, cookie: hostCookie, db, hostId: host.id, playerId: user.id });
  }
  await db.query("update sportmap.games set host_user_id = $1, open_slots = 0 where id = $2", [host.id, waitlistGame]);
  const waitlistPath = "/games/" + waitlistGame + "/join";
  const waitingForm = formFields(await (await request(waitlistPath, { headers: playerHeaders })).text());
  waitingForm.set("operation", "request");
  const waiting = await submit(waitlistPath, waitingForm, playerHeaders);
  assert.ok((await waiting.text()).includes("Đang trong danh sách chờ."));
  await db.query("update sportmap.games set open_slots = 1 where id = $1", [waitlistGame]);
  await db.query("select sportmap.advance_waitlist($1)", [waitlistGame]);
  const offers = await request("/my-games", { headers: playerHeaders });
  const offersHtml = await offers.text();
  assert.ok(offersHtml.includes("Xác nhận trước"));
  const offerInbox = await (await request("/notifications", { headers: playerHeaders })).text();
  assert.ok(offerInbox.includes(`href="/my-games#slot-${waitlistGame}"`));
  assert.ok(offerInbox.includes("Xác nhận trước") && offersHtml.includes(`id="slot-${waitlistGame}"`));
  if (process.env.SPORTMAP_BROWSER_SMOKE === "1") {
    const { checkOfferDeadline } = await import("./fixtures/p0-offer-browser.mjs");
    await checkOfferDeadline({ origin, cookie: session, db, gameId: waitlistGame });
  }
  const accept = formFields(offersHtml, (form) => form.includes(waitlistGame) && form.includes('value="claim"'));
  accept.set("operation", "claim");
  const accepted = await submit("/my-games", accept, playerHeaders);
  assert.ok((await accepted.text()).includes("Đã có suất."));

  const inbox = await request("/notifications", { headers: playerHeaders });
  const inboxHtml = await inbox.text();
  assert.equal(inbox.status, 200);
  assert.ok(inboxHtml.includes("Chủ kèo đã hủy buổi chơi."));
  assert.ok(inboxHtml.includes("Kèo có thay đổi ảnh hưởng đến người tham gia. Mở Kèo của tôi để xem thông tin và xác nhận lại khi được yêu cầu."));
  assert.ok(inboxHtml.includes("Đến lượt bạn.") && !inboxHtml.includes("Có người xin suất ở kèo bạn tổ chức."));
  assert.ok(inboxHtml.includes("Hiện không còn lời mời chờ bạn xác nhận cho kèo này."));
  assert.ok(!inboxHtml.includes(`href="/my-games#slot-${waitlistGame}"`));
  const noticeForm = formFields(inboxHtml, (form) => form.includes('name="eventId"'));
  const noticeId = noticeForm.get("eventId");
  await submit("/notifications", noticeForm, hostHeaders);
  const stillUnread = await (await request("/notifications", { headers: playerHeaders })).text();
  const markReadInput = 'name="eventId" value="' + noticeId + '"';
  assert.ok(stillUnread.includes(markReadInput));
  const read = await submit("/notifications", noticeForm, playerHeaders);
  assert.equal(read.status, 200);
  assert.ok(!(await read.text()).includes(markReadInput));

  const attendanceId = "http-attendance";
  await db.query("insert into sportmap.games (id,sport_id,venue_id,title_vi,title_en,starts_at,open_slots,level,fee_minor,status,host_user_id) values ($1,'badminton','sample-thao-dien','Buổi đã chơi','Past game',now()-interval '2 hours',1,'all',0,'open',$2)",[attendanceId,host.id]);
  await db.query("insert into sportmap.participations(game_id,player_id,status) values ($1,$2,'confirmed')",[attendanceId,user.id]);
  const attendancePath = "/games/" + attendanceId + "/attendance";
  assert.equal((await request(attendancePath)).status,307);
  const completion = formFields(await (await request(attendancePath,{headers:hostHeaders})).text());
  completion.set("confirm","on");
  assert.equal((await submit(attendancePath,completion,hostHeaders)).status,303,output);
  const hostPresence = formFields(await (await request(attendancePath,{headers:hostHeaders})).text());
  hostPresence.set("present","true");
  assert.equal((await submit(attendancePath,hostPresence,hostHeaders)).status,303,output);
  const ownPresence = formFields(await (await request(attendancePath,{headers:playerHeaders})).text());
  ownPresence.set("present","true");
  ownPresence.set("note","Đã tham dự.");
  assert.equal((await submit(attendancePath,ownPresence,playerHeaders)).status,303,output);
  const ownAccount = await (await request("/account",{headers:playerHeaders})).text();
  assert.ok(ownAccount.includes("1 buổi có mặt"));

  const stored = authCookies.map(cookie => cookie.split(";")[0]).join("; ").match(/^sportmap-auth=base64-(.+)$/);
  assert.ok(stored, "Expected a session in the Supabase SSR cookie");
  const stale = JSON.parse(Buffer.from(stored[1], "base64url").toString("utf8"));
  stale.expires_at = now - 60;
  const staleCookie = "sportmap-auth=base64-" + payload(stale);
  const refreshed = await request("/my-games", { headers: { cookie: staleCookie } });
  assert.equal(refreshed.status, 200, output);
  assert.equal(refreshes, 1);
  const refreshedCookies = refreshed.headers.getSetCookie();
  assert.ok(refreshedCookies.length > 0);
  const refreshedSession = refreshedCookies.map((cookie) => cookie.split(";")[0]).join("; ");
  assert.notEqual(refreshedSession, session);

  const refreshedAccount = await request("/account", { headers: { cookie: refreshedSession } });
  assert.equal(refreshedAccount.status, 200, output);
  const signOut = await submit("/account", formFields(await refreshedAccount.text(),form=>form.includes("Đăng xuất"),true), { cookie: refreshedSession });
  assert.equal(signOut.status, 303, output);
  assert.equal(signOut.headers.get("location"), "/");
  assert.equal(revoked, true);
  assert.ok(signOut.headers.getSetCookie().some((cookie) => /;\s*Max-Age=0/i.test(cookie)));
  const signedOutBoundary = signOut.headers.getSetCookie().find(cookie => cookie.startsWith("sportmap-session-boundary="));
  assert.match(signedOutBoundary, /^sportmap-session-boundary=[a-f0-9-]{36};/);
  assert.notEqual(signedOutBoundary, boundary);
  assert.equal((await request("/my-games", { headers: { cookie: refreshedSession } })).status, 307);
  assert.equal((await request("/account", { headers: { cookie: refreshedSession } })).status, 307);
  const deletePath = "/account/delete";
  await db.query('delete from sportmap.administrators where user_id=$1',[host.id]);
  const deletePage = await request(deletePath,{headers:hostHeaders});
  assert.equal(deletePage.status,200,output);
  const sendDeletion = formFields(await deletePage.text());
  const deletionSent = await submit(deletePath,sendDeletion,hostHeaders);
  assert.equal(deletionSent.status,200,output);
  const deletionForm = formFields(await deletionSent.text(),form=>form.includes('name="word"'));
  deletionForm.set("token",code);
  deletionForm.set("word","DELETE");
  deletionForm.set("confirm","on");
  const deleted = await submit(deletePath,deletionForm,hostHeaders);
  assert.equal(deleted.status,303,output);
  assert.equal(deleted.headers.get("location"),"/");
  assert.ok(deleted.headers.getSetCookie().some(cookie=>/Max-Age=0/i.test(cookie)));
  assert.ok(deleted.headers.getSetCookie().some(cookie => /^sportmap-session-boundary=[a-f0-9-]{36};/.test(cookie)));
  assert.equal((await db.query("select count(*)::int as count from auth.users where id=$1",[host.id])).rows[0].count,0);
  assert.equal((await request("/account",{headers:hostHeaders})).status,307);

  const { checkPasswordRecovery } = await import("./fixtures/password-recovery-http.mjs");
  await checkPasswordRecovery({request,submit,formFields,email:recoveryEmail,code:recoveryCode,faults,authStats});
  const {checkSignup}=await import("./fixtures/signup-http.mjs");
  await checkSignup({request,submit,formFields,email:signupUser.email,stats:signupStats,faults});
  if (process.env.SPORTMAP_PASSWORD_SMOKE === "1") {
    const {checkPasswordAuthUI}=await import("./fixtures/password-auth-browser.mjs");
    await checkPasswordAuthUI({origin,email:recoveryEmail,code:recoveryCode});
  }
});
