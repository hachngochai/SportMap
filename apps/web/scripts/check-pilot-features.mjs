const waitlist = "DISCOVERY_WAITLIST_ENABLED";
const avatar = "SPORTMAP_AVATAR_ENABLED";
const gallery = "SPORTMAP_GALLERY_ENABLED";
const cover = "SPORTMAP_GAME_COVER_ENABLED";
const publicCover = "SPORTMAP_PUBLIC_GAME_COVER_ENABLED";
const finder = "SPORTMAP_FINDER_AVATAR_ENABLED";
const groups = "SPORTMAP_GROUPS_ENABLED";
const aa="SPORTMAP_AA_ENABLED";
const sessionLocations="SPORTMAP_SESSION_LOCATIONS_ENABLED";
const groupPhotos = "SPORTMAP_GROUP_PHOTOS_ENABLED";
const journeys = "SPORTMAP_PILOT_JOURNEY_KEY";
const media = [avatar, gallery, cover, publicCover, finder, groupPhotos];

const avatarRpcs = [
  "sportmap_avatar_begin(uuid,uuid,text)",
  "sportmap_avatar_activate(uuid,uuid)",
  "sportmap_avatar_current(uuid)",
  "sportmap_avatar_remove(uuid)",
  "sportmap_avatar_cleanup(uuid[])",
];
const galleryRpcs = [
  "sportmap_avatar_begin(uuid,uuid,text,integer)",
  "sportmap_avatar_current(uuid,integer)",
  "sportmap_avatar_remove(uuid,integer)",
];
const coverRpcs = [
  "sportmap_cover_begin(uuid,uuid,text,text,boolean)",
  "sportmap_cover_activate(uuid,text,uuid)",
  "sportmap_cover_current(uuid,text)",
  "sportmap_cover_remove(uuid,text)",
  "sportmap_cover_version(uuid,text,uuid)",
  "sportmap_cover_reported(uuid,bigint)",
];
const coverWebRpcs = [
  "sportmap_game_cover_access(text)",
  "sportmap_report_game_cover(uuid,text)",
  "sportmap_remove_reported_game_cover(bigint)",
];
const finderWebRpcs = [
  "sportmap_my_avatar_sharing()",
  "sportmap_set_avatar_sharing(uuid,boolean)",
  "sportmap_find_players_with_avatars(text,text,text,integer,text,text,text)",
];

export class PilotFeatureError extends Error {}

export async function checkPilotJobGrants(sql, emailEnabled) {
  const procedures = ["sportmap_process_due_jobs()"];
  if (emailEnabled) procedures.push("sportmap_lease_session_email(integer)",
    "sportmap_session_email_message(uuid,uuid)", "sportmap_finish_session_email(uuid,uuid,text)");
  const [invalid] = await sql.unsafe(`
    select wanted.signature
    from jsonb_array_elements_text($1::text::jsonb) wanted(signature)
    left join pg_proc p on p.oid = to_regprocedure('public.' || wanted.signature)
    where p.oid is null or not p.prosecdef or not has_function_privilege(current_user, p.oid, 'EXECUTE')
      or has_function_privilege('anon', p.oid, 'EXECUTE')
      or has_function_privilege('authenticated', p.oid, 'EXECUTE')
      or has_function_privilege('sportmap_discovery_reader', p.oid, 'EXECUTE')
    order by wanted.signature limit 1
  `, [JSON.stringify(procedures)]);
  if (invalid) throw new PilotFeatureError("Job RPC or grants missing or incorrect: " + invalid.signature);
}

export function pilotFlags(env) {
  for (const key of [waitlist, groups,aa,sessionLocations, ...media]) {
    if (env[key] !== undefined && !["true", "false"].includes(env[key])) {
      throw new PilotFeatureError(key + " must be true or false.");
    }
  }
  if (env.SPORTMAP_AVATAR_CLEANUP_TOKEN) {
    throw new PilotFeatureError("Keep the avatar cleanup token out of the web environment.");
  }
  const enabled = new Set([waitlist, groups,aa,sessionLocations, ...media].filter((key) => env[key] === "true"));
  if (env[journeys]) {
    if (!/^[a-f0-9]{64}$/.test(env[journeys])) throw new PilotFeatureError(journeys + " must be 64 lowercase hex characters.");
    enabled.add(journeys);
  }
  if (enabled.has(finder) && !enabled.has(avatar)) {
    throw new PilotFeatureError("Finder avatar requires avatar management to be enabled.");
  }
  if (enabled.has(publicCover) && !enabled.has(cover)) {
    throw new PilotFeatureError("Public covers require private cover management to be enabled.");
  }
  if (enabled.has(sessionLocations) && !enabled.has(aa)) throw new PilotFeatureError("Session locations require AA.");
  if (enabled.has(groupPhotos) && !enabled.has(groups)) throw new PilotFeatureError("Group photos require groups to be enabled.");
  return enabled;
}

export async function checkPilotFeatures(sql, auth, key, enabled, request = fetch) {
  if(enabled.has(aa)){
    let result;try{[result]=await sql.unsafe('select public.sportmap_aa_capability() as capability');}catch{throw new PilotFeatureError('AA migrations or capability grants are incomplete.');}
    const cap=result?.capability;
    if(cap?.version!==1||cap?.domainVersion!==1||cap?.timeVersion!==1||cap?.ready!==true)throw new PilotFeatureError('AA capability must be activated only after complete migrations and QA.');
  }
  if (enabled.has(sessionLocations)) {
    const [row] = await sql.unsafe("select sportmap.session_location_capability('VN') as version");
    if (row?.version !== 1) throw new PilotFeatureError("Session location capability is disabled.");
    await sql.unsafe("select id, session_kind from sportmap.discovery_game_locations limit 0");
    const [invalid] = await sql.unsafe(`
      select required.name, c.oid is null as missing
      from (values ('participations'), ('session_templates'), ('session_expenses'),
        ('session_court_rotations'), ('session_email_outbox')) required(name)
      left join pg_class c on c.oid = to_regclass('sportmap.' || required.name)
      where c.oid is null or has_table_privilege(current_user, c.oid, 'SELECT,INSERT,UPDATE,DELETE')
        or has_any_column_privilege(current_user, c.oid, 'SELECT,INSERT,UPDATE')
      order by required.name limit 1
    `);
    if (invalid) throw new PilotFeatureError(invalid.missing
      ? "Missing V5 table: " + invalid.name : "V5 reader has private table access: " + invalid.name);
    const [allocation] = await sql.unsafe(`
      select exists (select from pg_trigger t
        where t.tgrelid = 'sportmap.game_pair_requests'::regclass
          and t.tgname = 'attach_court_pair_seats' and t.tgenabled in ('O','A')) as ready
    `);
    if (!allocation?.ready) throw new PilotFeatureError("Court pair allocation migration is incomplete.");
    const [pairPolicy] = await sql.unsafe(`
      select to_regprocedure('sportmap.game_pair_can_register(uuid,uuid,uuid)') is not null as ready
    `);
    if (!pairPolicy?.ready) throw new PilotFeatureError("Pair registration permission migration is incomplete.");
  }
  if (enabled.has(waitlist)) {
    const [view] = await sql.unsafe(`
      select c.relkind = 'v' and 'security_barrier=true' = any(c.reloptions) as barrier,
        has_table_privilege(current_user, c.oid, 'SELECT') as readable,
        has_any_column_privilege('anon', c.oid, 'SELECT')
          or has_any_column_privilege('authenticated', c.oid, 'SELECT') as exposed
      from pg_class c join pg_namespace n on n.oid = c.relnamespace
      where n.nspname = 'sportmap' and c.relname = 'discovery_waitlist_games'
    `);
    if (!view?.barrier || !view.readable || view.exposed) {
      throw new PilotFeatureError("The waitlist view or its reader grants are missing or incorrect.");
    }
    await sql.unsafe("select id, starts_at, game_choices from sportmap.discovery_waitlist_games limit 0");
  }
  if (!enabled.has(aa)&&!enabled.has(groups) && !enabled.has(journeys) && !media.some((flag) => enabled.has(flag))) return;

  const withMedia = media.some((flag) => enabled.has(flag));
  const service = withMedia ? [...avatarRpcs] : [];
  const authenticated = [];
  if(enabled.has(aa))authenticated.push('sportmap_save_discovery_profile_v4(text,text,text,text,text[],text,text,text,jsonb,text,jsonb,jsonb,jsonb)',
    'sportmap_find_players_v4(text,text,text,integer,text,text,text,jsonb,boolean,boolean)',
    'sportmap_create_game_v3(uuid,text,text,timestamp,integer,text,jsonb,text,jsonb,uuid,jsonb,integer,integer)',
    'sportmap_reschedule_game_v2(text,integer,text,timestamp,jsonb)','sportmap_public_player_profile(uuid)','sportmap_set_profile_visibility(text)',
    'sportmap_my_availability()','sportmap_my_sport_domains()','sportmap_my_editable_domain(text)');
  const probes = withMedia ? [["sportmap-avatar", {}]] : [];
  if (enabled.has(sessionLocations)) authenticated.push(
    'sportmap_create_session_v2(uuid,text,text,jsonb,timestamp,integer,text,jsonb,text,jsonb,uuid,jsonb,integer,integer,jsonb,jsonb)',
    'sportmap_create_preset_session(uuid,text,text,jsonb,timestamp,integer,text,jsonb,text,jsonb,uuid,jsonb,integer,integer,jsonb,jsonb,text,integer,text)',
    'sportmap_game_guests(text)', 'sportmap_game_capacity(text)',
    'sportmap_reserve_guest_seat(text,integer,uuid,text,text)', 'sportmap_release_guest_seat(text,integer,uuid)',
    'sportmap_link_guest_seat(text,integer,uuid,uuid)', 'sportmap_claim_guest_seat(text,uuid)',
    'sportmap_update_session_capacity(text,integer,uuid,jsonb)',
    'sportmap_session_location(text)', 'sportmap_session_terms(text)', 'sportmap_update_session_terms(text,integer,uuid,jsonb,jsonb)',
    'sportmap_football_lineup_access(text)', 'sportmap_football_lineup(text)',
    'sportmap_save_football_lineup(text,integer,integer,uuid,jsonb)',
    'sportmap_reschedule_session(uuid,text,integer,jsonb,timestamp,jsonb)',
    'sportmap_editable_badminton_plan(text)', 'sportmap_change_badminton_plan(text,integer,uuid,jsonb,integer)',
    'sportmap_badminton_rotation(text)', 'sportmap_badminton_rotation_access(text)',
    'sportmap_update_badminton_rotation(text,integer,integer,uuid,text,text,text,jsonb)',
    'sportmap_my_game_pairs_v3()', 'sportmap_court_rotation(text)',
    'sportmap_update_court_rotation_v2(text,integer,integer,uuid,text,text,text,jsonb,jsonb)',
    'sportmap_my_pickleball_ratings()', 'sportmap_change_tennis_courts(text,integer,uuid,jsonb,integer,integer)',
    'sportmap_accept_billiards_slot(text,integer,text)', 'sportmap_editable_running_plan(text)',
    'sportmap_set_activity_group(text,integer,uuid,text)', 'sportmap_set_cycling_entry(text,integer,text,boolean,text,uuid,text)',
    'sportmap_set_pool_entry(text,integer,integer,uuid,text)', 'sportmap_session_expenses(text)',
    'sportmap_write_session_expense(text,uuid,uuid,integer,text,jsonb)', 'sportmap_session_email_preference()',
    'sportmap_set_session_email_preference(boolean)', 'sportmap_review_attendance_case(uuid,text,text)',
    'sportmap_manage_game_handover(text,integer,uuid,text,uuid)', 'sportmap_admin_operations(text)',
    'sportmap_session_template(text,text,bigint)', 'sportmap_my_player_details_v5()', 'sportmap_game_view_context_v5(text,boolean)');
  if (enabled.has(sessionLocations)) authenticated.push(
    'sportmap_create_football_opponent_intent(uuid,text,text,text,text,text)',
    'sportmap_play_intents_page_v3(text,text,text,boolean,uuid,text,text,text)');
  if (enabled.has(groups)&&enabled.has(sessionLocations)) authenticated.push(
    'sportmap_publish_group_occurrence(text,uuid)', 'sportmap_set_group_rsvp_v2(text,uuid,boolean,integer)',
    'sportmap_group_calendar(text,uuid)', 'sportmap_private_occurrence_attendees(text,uuid,uuid)',
    'sportmap_save_group_series(text,uuid,integer,uuid,date,integer[],time,date)',
    'sportmap_manage_group_handover(text,uuid,uuid,text,uuid)', 'sportmap_group_publication(text,uuid)',
    'sportmap_football_match(text,uuid)', 'sportmap_football_match_team(text,uuid)',
    'sportmap_propose_football_match(text,uuid,uuid,uuid,timestamp,jsonb)',
    'sportmap_update_football_match(text,uuid,integer,uuid,text,timestamp,jsonb)');
  if (enabled.has(groups)) {
    await sql.unsafe("select sport_groups_enabled from sportmap.countries limit 0");
    authenticated.push("sportmap_create_sport_group(text,uuid,text,text,text,text,integer,time,integer,uuid)",
      "sportmap_request_group_membership(text,uuid,text)", "sportmap_manage_sport_group(text,uuid,text,uuid)",
      "sportmap_set_group_rsvp(text,uuid,boolean)", "sportmap_send_team_invite(text,uuid,uuid,uuid,timestamp)",
      "sportmap_answer_team_invite(text,uuid,text)", "sportmap_my_sport_groups(text)", "sportmap_group_profile(text,uuid)",
      "sportmap_group_schedule_roles(text)", "sportmap_update_group_profile(text,uuid,text)",
      "sportmap_set_group_schedule_role(text,uuid,uuid,boolean)");
  }
  if (enabled.has(journeys)) {
    await sql.unsafe("select pilot_journeys_enabled from sportmap.countries limit 0");
    authenticated.push("sportmap_record_pilot_search(text,text[])", "sportmap_record_pilot_game_step(text,uuid,text,text)");
  }
  if (enabled.has(groupPhotos)) {
    await sql.unsafe("select group_photos_enabled from sportmap.countries limit 0");
    service.push("sportmap_group_photo_begin(uuid,uuid,uuid,text,uuid[],boolean)", "sportmap_group_photo_activate(uuid,uuid,uuid)",
      "sportmap_group_photo_remove(uuid,uuid)", "sportmap_group_photo_current(uuid,uuid,uuid)",
      "sportmap_group_photo_review_image(uuid,uuid)");
    authenticated.push("sportmap_group_photo_summary(uuid)", "sportmap_consent_group_photo(uuid,uuid,boolean)",
      "sportmap_group_photo_queue()", "sportmap_review_group_photo(uuid,text)", "sportmap_report_group_photo(uuid,uuid,text)");
    probes.push(["sportmap-group-photo", { "X-Photo-Group": "00000000-0000-0000-0000-000000000000" }]);
  }
  if (enabled.has(gallery)) {
    service.push(...galleryRpcs);
    probes.push(["sportmap-profile-gallery", { "X-Profile-Gallery-Slot": "1" }]);
  }
  if (enabled.has(cover)) {
    service.push(...coverRpcs);
    authenticated.push(...coverWebRpcs);
    probes.push(["sportmap-game-cover", { "X-Cover-Game": "pilot-probe" }]);
  }
  if (enabled.has(publicCover)) {
    service.push("sportmap_cover_public(text,uuid)", "sportmap_cover_review_image(uuid,uuid)");
    authenticated.push("sportmap_my_cover_publication(text)", "sportmap_request_cover_publication(text,uuid,boolean)",
      "sportmap_public_cover_review_queue()", "sportmap_review_cover_publication(uuid,boolean)");
    await sql.unsafe("select sportmap.public_cover_key('pilot-probe')");
    probes.push(["sportmap-game-cover", { "X-Cover-Review": "00000000-0000-0000-0000-000000000000" }]);
  }
  if (enabled.has(finder)) {
    service.push("sportmap_avatar_finder_current(uuid,uuid,text)");
    authenticated.push(...finderWebRpcs);
    probes.push(["sportmap-finder-avatar", {
      "X-Finder-Profile": "00000000-0000-0000-0000-000000000000",
      "X-Finder-Sport": "badminton",
    }]);
  }

  const expected = [...service.map((signature) => ({ signature, role: "service_role" })),
    ...authenticated.map((signature) => ({ signature, role: "authenticated" }))];
  // Bind the already serialized payload as text so the driver does not encode it twice.
  const [invalid] = await sql.unsafe(`
    select wanted.signature
    from jsonb_to_recordset($1::text::jsonb) as wanted(signature text, role name)
    left join pg_proc p on p.oid = to_regprocedure('public.' || wanted.signature)
    where p.oid is null or not p.prosecdef
      or not has_function_privilege(wanted.role, p.oid, 'EXECUTE')
      or has_function_privilege('anon', p.oid, 'EXECUTE')
      or has_function_privilege(current_user, p.oid, 'EXECUTE')
      or (wanted.role = 'service_role' and has_function_privilege('authenticated', p.oid, 'EXECUTE'))
    order by wanted.signature limit 1
  `, [JSON.stringify(expected)]);
  if (invalid) throw new PilotFeatureError("Pilot RPC or grants missing or incorrect: " + invalid.signature);

  await Promise.all(probes.map(async ([name, headers]) => {
    let response;
    try {
      response = await request(new URL("/functions/v1/" + name, auth), {
        headers: { apikey: key, ...headers },
        redirect: "error",
        signal: AbortSignal.timeout(5000),
      });
    } catch {
      throw new PilotFeatureError(name + " could not be reached.");
    }
    await response.body?.cancel().catch(() => {});
    const cache = response.headers.get("Cache-Control")?.toLowerCase().split(",").map((value) => value.trim());
    if (response.status !== 401 || !cache?.includes("private") || !cache.includes("no-store")) {
      throw new PilotFeatureError(name + " did not return the expected private guest rejection.");
    }
  }));
}
