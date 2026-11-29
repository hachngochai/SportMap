import { DurableObject } from "cloudflare:workers";
import {
  AREA_GROUP_THRESHOLD,
  CANCEL_REASON_LABELS,
  CITY_CENTERS,
  CITY_LABELS,
  EVENT_TYPE_LABELS,
  GITHUB_PAGES_ORIGIN,
  GRANT_TTL_MS,
  PLAY_CELLS,
  RADAR_GROUP_THRESHOLD,
  RADAR_TTL_MS,
  SPORT_META,
  VALID_ATTENDANCE,
  VALID_CANCEL_REASONS,
  VALID_EVENT_TYPES,
  VALID_INTENT_TYPES,
  VALID_SPORTS,
  VALID_VISIBILITIES,
  adminReviewPartnerRequestSql,
  adminSetUserRoleSql,
  assertNoContactLeak,
  authLoginSql,
  authRegisterSql,
  authResolveSessionSql,
  checkRateLimitSql,
  claimAdminSql,
  defaultSlotsForSport,
  ensureBootstrapAdminSql,
  foldVi,
  formatDmThreadSql,
  getAdminOverviewSql,
  getMyPartnerRequestSql,
  haversineKm,
  listNotificationsSql,
  pushNotificationSql,
  requestDmSql,
  roundCoarseCoord,
  sanitizeText,
  sha256Hex,
  submitFeedbackSql,
  submitPartnerRequestSql,
} from "./shared.mjs";

export class SportMapArenaDB extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    this._catalog = null;
    this.ctx.blockConcurrencyWhile(async () => {
      this.ensureSchema();
    });
  }

  ensureColumn(table, col, def) {
    const cols = this.ctx.storage.sql.exec(`PRAGMA table_info(${table})`).toArray().map((r) => r.name);
    if (!cols.includes(col)) {
      this.ctx.storage.sql.exec(`ALTER TABLE ${table} ADD COLUMN ${col} ${def}`);
    }
  }

  ensureSchema() {
    this.ctx.storage.sql.exec(`
      CREATE TABLE IF NOT EXISTS games (
        id TEXT PRIMARY KEY, city TEXT NOT NULL, sport_id TEXT NOT NULL, title TEXT NOT NULL,
        time_text TEXT NOT NULL, short_time TEXT NOT NULL, venue TEXT NOT NULL, source_badge TEXT NOT NULL,
        format TEXT NOT NULL, level TEXT NOT NULL, host_name TEXT NOT NULL, host_trust TEXT NOT NULL,
        reason TEXT NOT NULL, total_seats INTEGER NOT NULL, filled_seats INTEGER NOT NULL,
        fee_note TEXT NOT NULL, tags_json TEXT NOT NULL, selector_label TEXT NOT NULL,
        slots_json TEXT NOT NULL, revision INTEGER NOT NULL DEFAULT 1,
        is_user_created INTEGER NOT NULL DEFAULT 0, created_at TEXT NOT NULL
      );
      CREATE TABLE IF NOT EXISTS participations (
        id TEXT PRIMARY KEY, game_id TEXT NOT NULL, client_id TEXT NOT NULL, player_name TEXT NOT NULL,
        slot_id TEXT NOT NULL, slot_label TEXT NOT NULL, seats INTEGER NOT NULL,
        is_waitlist INTEGER NOT NULL DEFAULT 0, request_id TEXT UNIQUE, created_at TEXT NOT NULL,
        UNIQUE(game_id, client_id)
      );
      CREATE TABLE IF NOT EXISTS game_messages (
        id TEXT PRIMARY KEY, game_id TEXT NOT NULL, client_id TEXT NOT NULL,
        sender_name TEXT NOT NULL, body TEXT NOT NULL, created_at TEXT NOT NULL
      );
      CREATE TABLE IF NOT EXISTS intents (
        id TEXT PRIMARY KEY, city TEXT NOT NULL, sport_id TEXT NOT NULL, area_label TEXT NOT NULL,
        title TEXT NOT NULL, time_window TEXT NOT NULL, level_note TEXT NOT NULL,
        creator_name TEXT NOT NULL, interest_count INTEGER NOT NULL DEFAULT 1, created_at TEXT NOT NULL
      );
      CREATE TABLE IF NOT EXISTS intent_interests (
        intent_id TEXT NOT NULL, client_id TEXT NOT NULL, created_at TEXT NOT NULL,
        PRIMARY KEY (intent_id, client_id)
      );
      CREATE TABLE IF NOT EXISTS player_profiles (
        client_id TEXT PRIMARY KEY, display_name TEXT NOT NULL, city TEXT NOT NULL,
        sports_json TEXT NOT NULL, updated_at TEXT NOT NULL
      );
      CREATE TABLE IF NOT EXISTS venues (
        id TEXT PRIMARY KEY, city TEXT NOT NULL, name TEXT NOT NULL, district TEXT NOT NULL,
        address TEXT NOT NULL, lat REAL NOT NULL, lng REAL NOT NULL, sports_json TEXT NOT NULL,
        venue_type TEXT NOT NULL, facilities TEXT NOT NULL, open_hours TEXT NOT NULL,
        verified INTEGER NOT NULL DEFAULT 1, created_at TEXT NOT NULL
      );
      CREATE TABLE IF NOT EXISTS venue_proposals (
        id TEXT PRIMARY KEY, city TEXT NOT NULL, name TEXT NOT NULL, district TEXT NOT NULL,
        address TEXT NOT NULL, sports_json TEXT NOT NULL, note TEXT NOT NULL,
        proposer_id TEXT NOT NULL, proposer_name TEXT NOT NULL,
        status TEXT NOT NULL DEFAULT 'pending_review', created_at TEXT NOT NULL
      );
      CREATE TABLE IF NOT EXISTS game_expenses (
        id TEXT PRIMARY KEY, game_id TEXT NOT NULL, label TEXT NOT NULL, amount_vnd INTEGER NOT NULL,
        paid_by TEXT NOT NULL, settled INTEGER NOT NULL DEFAULT 0, created_by TEXT NOT NULL, created_at TEXT NOT NULL
      );
      CREATE TABLE IF NOT EXISTS ready_radar (
        actor_id TEXT PRIMARY KEY, city TEXT NOT NULL, sport_id TEXT NOT NULL,
        play_cell TEXT NOT NULL, expires_at INTEGER NOT NULL, created_at TEXT NOT NULL
      );
      CREATE TABLE IF NOT EXISTS radar_grants (
        grant_token TEXT PRIMARY KEY, target_id TEXT NOT NULL, target_label TEXT NOT NULL,
        sport_id TEXT NOT NULL, play_cell TEXT NOT NULL, expires_at INTEGER NOT NULL
      );
      CREATE TABLE IF NOT EXISTS sport_groups (
        id TEXT PRIMARY KEY, city TEXT NOT NULL, sport_id TEXT NOT NULL, name TEXT NOT NULL,
        area TEXT NOT NULL, schedule TEXT NOT NULL, venue TEXT NOT NULL, level TEXT NOT NULL,
        note TEXT NOT NULL, max_rsvp INTEGER NOT NULL DEFAULT 16, member_count INTEGER NOT NULL DEFAULT 1,
        rsvp_count INTEGER NOT NULL DEFAULT 1, owner_id TEXT NOT NULL DEFAULT '',
        join_code TEXT NOT NULL DEFAULT '', created_at TEXT NOT NULL
      );
      CREATE TABLE IF NOT EXISTS group_members (
        group_id TEXT NOT NULL, actor_id TEXT NOT NULL, member_name TEXT NOT NULL,
        rsvped INTEGER NOT NULL DEFAULT 0, joined_at TEXT NOT NULL, PRIMARY KEY (group_id, actor_id)
      );
      CREATE TABLE IF NOT EXISTS safety_reports (
        id TEXT PRIMARY KEY, reporter_id TEXT NOT NULL, target_type TEXT NOT NULL,
        target_id TEXT NOT NULL, reason TEXT NOT NULL, detail TEXT NOT NULL,
        snapshot_json TEXT NOT NULL, status TEXT NOT NULL DEFAULT 'open', created_at TEXT NOT NULL
      );
      CREATE TABLE IF NOT EXISTS auth_users (
        id TEXT PRIMARY KEY, email TEXT NOT NULL UNIQUE, display_name TEXT NOT NULL,
        password_hash TEXT NOT NULL, password_salt TEXT NOT NULL, city TEXT NOT NULL DEFAULT 'hcm', created_at TEXT NOT NULL
      );
      CREATE TABLE IF NOT EXISTS auth_sessions (
        token_hash TEXT PRIMARY KEY, user_id TEXT NOT NULL, expires_at INTEGER NOT NULL, created_at TEXT NOT NULL
      );
      CREATE TABLE IF NOT EXISTS dm_threads (
        id TEXT PRIMARY KEY, sender_id TEXT NOT NULL, sender_name TEXT NOT NULL,
        target_id TEXT NOT NULL, target_name TEXT NOT NULL, sport_id TEXT NOT NULL,
        context_note TEXT NOT NULL, status TEXT NOT NULL DEFAULT 'pending',
        created_at TEXT NOT NULL, updated_at TEXT NOT NULL
      );
      CREATE TABLE IF NOT EXISTS dm_messages (
        id TEXT PRIMARY KEY, thread_id TEXT NOT NULL, sender_id TEXT NOT NULL,
        sender_name TEXT NOT NULL, body TEXT NOT NULL, created_at TEXT NOT NULL
      );
      CREATE TABLE IF NOT EXISTS notifications (
        id TEXT PRIMARY KEY, actor_id TEXT NOT NULL, kind TEXT NOT NULL, title TEXT NOT NULL,
        body TEXT NOT NULL, link_json TEXT NOT NULL DEFAULT '{}', is_read INTEGER NOT NULL DEFAULT 0, created_at TEXT NOT NULL
      );
      CREATE TABLE IF NOT EXISTS feedback_items (
        id TEXT PRIMARY KEY, actor_id TEXT NOT NULL, category TEXT NOT NULL, message TEXT NOT NULL,
        contact_email TEXT NOT NULL DEFAULT '', allow_contact INTEGER NOT NULL DEFAULT 0,
        page_context TEXT NOT NULL DEFAULT '', status TEXT NOT NULL DEFAULT 'received', created_at TEXT NOT NULL
      );
      CREATE TABLE IF NOT EXISTS rate_limits (
        bucket_key TEXT PRIMARY KEY, hits INTEGER NOT NULL DEFAULT 0, reset_at INTEGER NOT NULL
      );
      CREATE TABLE IF NOT EXISTS dm_directory (
        actor_id TEXT PRIMARY KEY, friend_code TEXT NOT NULL UNIQUE, display_name TEXT NOT NULL,
        city TEXT NOT NULL DEFAULT 'hcm', sport_id TEXT NOT NULL DEFAULT 'badminton',
        discoverable INTEGER NOT NULL DEFAULT 0, last_seen_at INTEGER NOT NULL DEFAULT 0, updated_at TEXT NOT NULL
      );
      CREATE TABLE IF NOT EXISTS partner_requests (
        id TEXT PRIMARY KEY, user_id TEXT NOT NULL, user_name TEXT NOT NULL, user_email TEXT NOT NULL,
        city TEXT NOT NULL DEFAULT 'hcm', venue_id TEXT NOT NULL DEFAULT '', venue_name TEXT NOT NULL,
        badge_requested TEXT NOT NULL, note TEXT NOT NULL DEFAULT '', status TEXT NOT NULL DEFAULT 'pending',
        created_at TEXT NOT NULL, reviewed_at TEXT NOT NULL DEFAULT '', reviewed_by TEXT NOT NULL DEFAULT ''
      );
      CREATE TABLE IF NOT EXISTS admin_audit_logs (
        id TEXT PRIMARY KEY, admin_id TEXT NOT NULL, admin_name TEXT NOT NULL,
        target_user_id TEXT NOT NULL, target_name TEXT NOT NULL, action TEXT NOT NULL,
        detail TEXT NOT NULL, created_at TEXT NOT NULL
      );
      CREATE TABLE IF NOT EXISTS venue_events (
        id TEXT PRIMARY KEY, city TEXT NOT NULL, venue_id TEXT NOT NULL DEFAULT '', venue_name TEXT NOT NULL,
        sport_id TEXT NOT NULL, event_type TEXT NOT NULL DEFAULT 'open_play', title TEXT NOT NULL,
        time_window TEXT NOT NULL, fee_note TEXT NOT NULL DEFAULT '', description TEXT NOT NULL,
        organizer_id TEXT NOT NULL DEFAULT '', organizer_name TEXT NOT NULL, organizer_badge TEXT NOT NULL,
        status TEXT NOT NULL DEFAULT 'active', created_at TEXT NOT NULL, updated_at TEXT NOT NULL
      );
      CREATE INDEX IF NOT EXISTS idx_games_sport ON games(sport_id, created_at DESC);
      CREATE INDEX IF NOT EXISTS idx_messages_game ON game_messages(game_id, created_at ASC);
      CREATE INDEX IF NOT EXISTS idx_participations_game ON participations(game_id, is_waitlist, created_at ASC);
      CREATE INDEX IF NOT EXISTS idx_venues_city ON venues(city, district);
      CREATE INDEX IF NOT EXISTS idx_expenses_game ON game_expenses(game_id, created_at ASC);
      CREATE INDEX IF NOT EXISTS idx_radar_cell ON ready_radar(city, sport_id, play_cell, expires_at);
      CREATE INDEX IF NOT EXISTS idx_notif_actor ON notifications(actor_id, created_at DESC);
      CREATE INDEX IF NOT EXISTS idx_dm_pair ON dm_threads(sender_id, target_id);
      CREATE INDEX IF NOT EXISTS idx_dm_msgs ON dm_messages(thread_id, created_at ASC);
      CREATE INDEX IF NOT EXISTS idx_dm_dir_code ON dm_directory(friend_code);
      CREATE INDEX IF NOT EXISTS idx_dm_dir_disc ON dm_directory(discoverable, last_seen_at DESC);
      CREATE INDEX IF NOT EXISTS idx_venue_events_city ON venue_events(city, status, created_at DESC);
    `);

    this.ensureColumn("auth_users", "role", "TEXT NOT NULL DEFAULT 'member'");
    this.ensureColumn("auth_users", "partner_badge", "TEXT NOT NULL DEFAULT ''");
    this.ensureColumn("auth_users", "partner_venue_id", "TEXT NOT NULL DEFAULT ''");
    this.ensureColumn("auth_users", "partner_venue_name", "TEXT NOT NULL DEFAULT ''");

    this.ensureColumn("games", "host_client_id", "TEXT NOT NULL DEFAULT ''");
    this.ensureColumn("games", "status", "TEXT NOT NULL DEFAULT 'open'");
    this.ensureColumn("games", "cancel_reason", "TEXT NOT NULL DEFAULT ''");
    this.ensureColumn("games", "venue_id", "TEXT NOT NULL DEFAULT ''");
    this.ensureColumn("games", "district", "TEXT NOT NULL DEFAULT ''");
    this.ensureColumn("games", "lat", "REAL");
    this.ensureColumn("games", "lng", "REAL");
    this.ensureColumn("participations", "needs_reconfirmation", "INTEGER NOT NULL DEFAULT 0");
    this.ensureColumn("participations", "attendance_status", "TEXT NOT NULL DEFAULT 'pending'");
    this.ensureColumn("intents", "intent_type", "TEXT NOT NULL DEFAULT 'session'");

    // Idempotent spelling fix on live seeded shards: Thanh Đạt -> Thành Đạt
    try {
      this.ctx.storage.sql.exec("UPDATE games SET host_name = REPLACE(host_name, 'Thanh Đạt', 'Thành Đạt') WHERE host_name LIKE '%Thanh Đạt%'");
      this.ctx.storage.sql.exec("UPDATE game_messages SET sender_name = REPLACE(sender_name, 'Thanh Đạt', 'Thành Đạt') WHERE sender_name LIKE '%Thanh Đạt%'");
      this.ctx.storage.sql.exec("UPDATE game_expenses SET paid_by = REPLACE(paid_by, 'Thanh Đạt', 'Thành Đạt') WHERE paid_by LIKE '%Thanh Đạt%'");
      this.ctx.storage.sql.exec("UPDATE intents SET creator_name = REPLACE(creator_name, 'Thanh Đạt', 'Thành Đạt') WHERE creator_name LIKE '%Thanh Đạt%'");
      this.ctx.storage.sql.exec("UPDATE player_profiles SET display_name = REPLACE(display_name, 'Thanh Đạt', 'Thành Đạt') WHERE display_name LIKE '%Thanh Đạt%'");
      this.ctx.storage.sql.exec("UPDATE notifications SET title = REPLACE(title, 'Thanh Đạt', 'Thành Đạt'), body = REPLACE(body, 'Thanh Đạt', 'Thành Đạt') WHERE title LIKE '%Thanh Đạt%' OR body LIKE '%Thanh Đạt%'");
    } catch {}
    this.ensureColumn("intents", "creator_client_id", "TEXT NOT NULL DEFAULT ''");
    this.ensureColumn("intents", "linked_game_id", "TEXT NOT NULL DEFAULT ''");
    this.ensureColumn("player_profiles", "visibility", "TEXT NOT NULL DEFAULT 'hidden'");
    this.ensureColumn("player_profiles", "play_cell", "TEXT NOT NULL DEFAULT ''");
    this.ensureColumn("player_profiles", "level_summary", "TEXT NOT NULL DEFAULT ''");
    this.ensureColumn("player_profiles", "schedule_note", "TEXT NOT NULL DEFAULT ''");
    this.ensureColumn("player_profiles", "bio", "TEXT NOT NULL DEFAULT ''");
    this.ensureColumn("player_profiles", "trust_rate", "INTEGER NOT NULL DEFAULT 96");
    this.ensureColumn("player_profiles", "sessions_count", "INTEGER NOT NULL DEFAULT 0");
  }

  async loadCatalog() {
    if (this._catalog) return this._catalog;
    const res = await fetch(`${GITHUB_PAGES_ORIGIN}/catalog.json`, {
      cf: { cacheEverything: true, cacheTtl: 86400 },
      headers: { "User-Agent": "SportMap-V7-Edge-Worker" },
    });
    if (!res.ok) return null;
    this._catalog = await res.json();
    return this._catalog;
  }

  async ensureSeeded(city) {
    const sql = this.ctx.storage.sql;
    const vCnt = Number(sql.exec("SELECT COUNT(*) AS cnt FROM venues").one().cnt);
    const gCnt = Number(sql.exec("SELECT COUNT(*) AS cnt FROM games").one().cnt);
    const grpCnt = Number(sql.exec("SELECT COUNT(*) AS cnt FROM sport_groups").one().cnt);
    const seedP = Number(sql.exec("SELECT COUNT(*) AS cnt FROM player_profiles WHERE client_id LIKE 'seed-%'").one().cnt);
    const missingCoords = sql.exec("SELECT id, venue FROM games WHERE lat IS NULL LIMIT 50").toArray();
    if (vCnt > 0 && gCnt > 0 && grpCnt > 0 && seedP > 0 && missingCoords.length === 0) return;

    const cat = await this.loadCatalog();
    const cityData = cat?.cities?.[city];
    if (!cityData) return;
    const now = new Date().toISOString();

    if (vCnt === 0) {
      for (const v of cityData.venues || []) {
        sql.exec(
          `INSERT OR IGNORE INTO venues (id, city, name, district, address, lat, lng, sports_json, venue_type, facilities, open_hours, verified, created_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?)`,
          v.id, city, v.name, v.district, v.address, v.lat, v.lng, JSON.stringify(v.sports), v.type, v.facilities, v.hours, now
        );
      }
    }

    if (gCnt === 0) {
      for (const g of cityData.games || []) {
        sql.exec(
          `INSERT INTO games (
            id, city, sport_id, title, time_text, short_time, venue, source_badge,
            format, level, host_name, host_trust, reason, total_seats, filled_seats,
            fee_note, tags_json, selector_label, slots_json, revision, is_user_created,
            created_at, host_client_id, status, cancel_reason, venue_id, district, lat, lng
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, 0, ?, 'seed-host', 'open', '', ?, ?, ?, ?)`,
          g.id, city, g.sport_id, g.title, g.time_text, g.short_time, g.venue, g.source_badge,
          g.format, g.level, g.host_name, g.host_trust, g.reason, g.total_seats, g.filled_seats,
          g.fee_note, JSON.stringify(g.tags), g.selector_label, JSON.stringify(g.slots), now,
          g.venue_id || "", g.district || "", g.lat ?? null, g.lng ?? null
        );
      }
      const bmId = `${city}-bm-1`;
      sql.exec(
        "INSERT INTO game_messages (id, game_id, client_id, sender_name, body, created_at) VALUES (?, ?, 'seed-host', 'Thành Đạt (Chủ kèo)', 'Sân đã chốt 2 thảm số 3 và 4, mọi người nhớ mang giày đế không để lại vệt nhé!', ?)",
        crypto.randomUUID(), bmId, now
      );
      sql.exec(
        "INSERT INTO game_expenses (id, game_id, label, amount_vnd, paid_by, settled, created_by, created_at) VALUES (?, ?, 'Tiền thuê 2 sân thảm (2 giờ)', 480000, 'Thành Đạt', 0, 'seed-host', ?)",
        crypto.randomUUID(), bmId, now
      );
      sql.exec(
        "INSERT INTO game_expenses (id, game_id, label, amount_vnd, paid_by, settled, created_by, created_at) VALUES (?, ?, '1 ống cầu chuẩn thi đấu', 240000, 'Thành Đạt', 0, 'seed-host', ?)",
        crypto.randomUUID(), bmId, now
      );
      sql.exec(
        "INSERT OR IGNORE INTO intents (id, city, sport_id, area_label, title, time_window, level_note, creator_name, interest_count, created_at, intent_type, creator_client_id) VALUES (?, ?, 'badminton', ?, 'Gom 4 người lập sân cầu lông tối Thứ 4', '19:30–21:30 · Thứ 4', 'Mức TB – TB+', 'Thành Đạt', 3, ?, 'session', 'seed-host')",
        `${city}-intent-1`, city, CITY_LABELS[city] || city, now
      );
      sql.exec(
        "INSERT OR IGNORE INTO intents (id, city, sport_id, area_label, title, time_window, level_note, creator_name, interest_count, created_at, intent_type, creator_client_id) VALUES (?, ?, 'pickleball', ?, 'Tuyển thành viên cố định Social Pickleball tối Thứ 7', '17:00–19:00 · Thứ 7', 'Chào người mới · 2.5+', 'Ngọc Hải', 4, ?, 'regular', 'seed-host')",
        `${city}-intent-2`, city, CITY_LABELS[city] || city, now
      );
      sql.exec(
        "INSERT OR IGNORE INTO intents (id, city, sport_id, area_label, title, time_window, level_note, creator_name, interest_count, created_at, intent_type, creator_client_id) VALUES (?, ?, 'football', ?, 'Tìm đội giao hữu Sân 7 tối Thứ 6 (chia tiền sân 50/50)', '19:30–21:00 · Thứ 6', 'Phong trào · Vui vẻ', 'Minh Quân FC', 2, ?, 'sparring', 'seed-host')",
        `${city}-intent-3`, city, CITY_LABELS[city] || city, now
      );
    } else if (missingCoords.length > 0) {
      const byName = new Map((cityData.venues || []).map((v) => [v.name, v]));
      for (const row of missingCoords) {
        const ven = byName.get(row.venue);
        if (ven) {
          sql.exec("UPDATE games SET venue_id = ?, district = ?, lat = ?, lng = ? WHERE id = ?", ven.id, ven.district, ven.lat, ven.lng, row.id);
        }
      }
      if (Number(sql.exec("SELECT COUNT(*) AS cnt FROM game_expenses WHERE game_id = ?", `${city}-bm-1`).one().cnt) === 0) {
        sql.exec(
          "INSERT INTO game_expenses (id, game_id, label, amount_vnd, paid_by, settled, created_by, created_at) VALUES (?, ?, 'Tiền thuê 2 sân thảm (2 giờ)', 480000, 'Thành Đạt', 0, 'seed-host', ?)",
          crypto.randomUUID(), `${city}-bm-1`, now
        );
      }
    }

    if (grpCnt === 0) {
      for (const grp of cityData.groups || []) {
        sql.exec(
          `INSERT OR IGNORE INTO sport_groups (id, city, sport_id, name, area, schedule, venue, level, note, max_rsvp, member_count, rsvp_count, owner_id, join_code, created_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'seed-host', ?, ?)`,
          grp.id, city, grp.sport_id, grp.name, grp.area, grp.schedule, grp.venue, grp.level, grp.note,
          grp.max_rsvp, grp.member_count, grp.rsvp_count, `SM-${city.toUpperCase()}-${grp.id.slice(-1)}`, now
        );
      }
    }

    if (seedP === 0) {
      for (const p of cityData.players || []) {
        sql.exec(
          `INSERT OR IGNORE INTO player_profiles (client_id, display_name, city, sports_json, updated_at, visibility, play_cell, level_summary, schedule_note, bio, trust_rate, sessions_count)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          p.client_id, p.display_name, city, JSON.stringify(p.sports), now, p.visibility, p.play_cell,
          p.level_summary, p.schedule_note, p.bio, p.trust_rate, p.sessions_count
        );
      }
    }

    const evCnt = Number(sql.exec("SELECT COUNT(*) AS cnt FROM venue_events WHERE city = ?", city).one().cnt);
    if (evCnt === 0) {
      const starterEvents = {
        hcm: [
          {
            id: "ev-hcm-kyhoa-cup",
            venueId: "v-hcm-kyhoa",
            venueName: "Nhà thi đấu Kỳ Hòa · Quận 10",
            sportId: "badminton",
            eventType: "tournament",
            title: "Giải Cầu lông Phong trào Mở rộng Kỳ Hòa Cup",
            timeWindow: "Chủ nhật · 08:00–17:00",
            feeNote: "Lệ phí chia ngoài app · Tặng ống cầu thi đấu",
            description: "Giải giao lưu đôi nam & đôi nam nữ dành cho người chơi phong trào TB đến Khá, thi đấu chia bảng đảm bảo tối thiểu 3 trận.",
            organizerName: "BQL Sân Kỳ Hòa",
            organizerBadge: "Đối tác Sân Kỳ Hòa",
          },
          {
            id: "ev-hcm-thuduc-pick",
            venueId: "v-hcm-thuduc-pb",
            venueName: "Cụm sân Pickleball An Phú · Thủ Đức",
            sportId: "pickleball",
            eventType: "open_play",
            title: "Đêm Giao lưu Open-Play Pickleball 6 Sân Có Mái Che",
            timeWindow: "Thứ 6 hàng tuần · 19:00–22:00",
            feeNote: "Ưu đãi giờ vàng · Miễn phí mượn vợt cho người mới",
            description: "Xoay vòng ghép cặp ngẫu nhiên mọi trình độ, có hướng dẫn luật nhanh 15 phút đầu cho thành viên mới.",
            organizerName: "An Phú Pickleball Club",
            organizerBadge: "Đối tác Cụm sân An Phú",
          },
        ],
        hn: [
          {
            id: "ev-hn-caugiay-cup",
            venueId: "v-hn-cg-bad",
            venueName: "Nhà thi đấu Cầu Giấy · Hà Nội",
            sportId: "badminton",
            eventType: "tournament",
            title: "Mini-Cup Cầu lông Giao lưu Cầu Giấy Weekend",
            timeWindow: "Thứ 7 · 14:00–18:30",
            feeNote: "Chia phí sân cầu ngoài app · Quà lưu niệm SportMap",
            description: "Sân thảm tiêu chuẩn, chia 2 bảng Trình độ Mới–TB và TB+–Khá cho cộng đồng cầu lông Hà Nội.",
            organizerName: "BQL Nhà thi đấu Cầu Giấy",
            organizerBadge: "Đối tác Sân Cầu Giấy",
          },
          {
            id: "ev-hn-tayho-run",
            venueId: "v-hn-tayho",
            venueName: "Hồ Tây · Trích Sài",
            sportId: "running",
            eventType: "open_play",
            title: "Sáng Chủ nhật Long-Run Hồ Tây (Pace 5:30 – 7:00)",
            timeWindow: "Chủ nhật · 05:30–07:30",
            feeNote: "Miễn phí · Có trạm nước tiếp sức tại vạch xuất phát",
            description: "Chạy bộ nhóm cộng đồng có pacer dẫn tốc theo 3 nhóm cự ly 5km, 10km và 15km.",
            organizerName: "West Lake Runners",
            organizerBadge: "Đối tác Cộng đồng Hồ Tây",
          },
        ],
        dn: [
          {
            id: "ev-dn-mykhe-pick",
            venueId: "v-dn-mykhe",
            venueName: "Tổ hợp Thể thao Mỹ Khê · Sơn Trà",
            sportId: "pickleball",
            eventType: "open_play",
            title: "Sunset Pickleball & Cầu lông Giao lưu Biển Mỹ Khê",
            timeWindow: "Thứ 7 · 17:00–20:30",
            feeNote: "Giảm 20% tiền sân cho thành viên SportMap",
            description: "Sự kiện mở kết nối bạn chơi địa phương và khách du lịch tại Đà Nẵng, ghép trình tự động theo bảng.",
            organizerName: "Mỹ Khê Sport Hub",
            organizerBadge: "Đối tác Sân Mỹ Khê",
          },
        ],
      };
      for (const ev of starterEvents[city] || starterEvents.hcm) {
        sql.exec(
          `INSERT OR IGNORE INTO venue_events (id, city, venue_id, venue_name, sport_id, event_type, title, time_window, fee_note, description, organizer_id, organizer_name, organizer_badge, status, created_at, updated_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'seed-partner', ?, ?, 'active', ?, ?)`,
          ev.id, city, ev.venueId, ev.venueName, ev.sportId, ev.eventType, ev.title, ev.timeWindow, ev.feeNote, ev.description, ev.organizerName, ev.organizerBadge, now, now
        );
      }
    }
  }

  // ---- Global Shard Delegates ----
  async authRegister(payload, ipKey, adminEmails = []) { return authRegisterSql(this.ctx.storage.sql, payload, ipKey, adminEmails); }
  async authLogin(payload, ipKey) { return authLoginSql(this.ctx.storage.sql, payload, ipKey); }
  async authResolveSession(rawToken) { return authResolveSessionSql(this.ctx.storage.sql, rawToken); }
  async ensureBootstrapAdmin(email, password, displayName) { return ensureBootstrapAdminSql(this.ctx.storage.sql, email, password, displayName); }
  async claimAdmin(authUser, setupKey, expectedKey, ipKey) { return claimAdminSql(this.ctx.storage.sql, authUser, setupKey, expectedKey, ipKey); }
  async submitPartnerRequest(authUser, payload) { return submitPartnerRequestSql(this.ctx.storage.sql, authUser, payload); }
  async getMyPartnerRequest(actorId) { return getMyPartnerRequestSql(this.ctx.storage.sql, actorId); }
  async getAdminOverview(adminUser) { return getAdminOverviewSql(this.ctx.storage.sql, adminUser); }
  async adminSetUserRole(adminUser, targetUserId, payload) { return adminSetUserRoleSql(this.ctx.storage.sql, adminUser, targetUserId, payload); }
  async adminReviewPartnerRequest(adminUser, requestId, payload) { return adminReviewPartnerRequestSql(this.ctx.storage.sql, adminUser, requestId, payload); }
  async authLogout(rawToken) {
    if (rawToken) this.ctx.storage.sql.exec("DELETE FROM auth_sessions WHERE token_hash = ?", await sha256Hex(rawToken));
    return { ok: true };
  }
  async pushNotification(actorId, kind, title, body, linkObj = {}) {
    pushNotificationSql(this.ctx.storage.sql, actorId, kind, title, body, linkObj);
  }
  async listNotifications(actorId) { return listNotificationsSql(this.ctx.storage.sql, actorId); }
  async markNotificationsRead(actorId, notificationId = null) {
    if (!actorId) return { ok: true };
    if (notificationId) this.ctx.storage.sql.exec("UPDATE notifications SET is_read = 1 WHERE id = ? AND actor_id = ?", notificationId, actorId);
    else this.ctx.storage.sql.exec("UPDATE notifications SET is_read = 1 WHERE actor_id = ?", actorId);
    return listNotificationsSql(this.ctx.storage.sql, actorId);
  }
  generateFriendCode() {
    const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
    const buf = crypto.getRandomValues(new Uint8Array(4));
    let out = "SM-";
    for (let i = 0; i < 4; i++) out += chars[buf[i] % chars.length];
    return out;
  }
  async upsertDmPresence(actorId, payload = {}) {
    if (!actorId || actorId.startsWith("seed-")) throw new Error("Thiếu thông tin phiên người dùng.");
    const sql = this.ctx.storage.sql;
    const existing = sql.exec("SELECT * FROM dm_directory WHERE actor_id = ?", actorId).toArray()[0];
    let friendCode = existing?.friend_code || "";
    if (!friendCode) {
      for (let attempt = 0; attempt < 8; attempt++) {
        const cand = this.generateFriendCode();
        if (sql.exec("SELECT actor_id FROM dm_directory WHERE friend_code = ?", cand).toArray().length === 0) {
          friendCode = cand;
          break;
        }
      }
      if (!friendCode) friendCode = `SM-${crypto.randomUUID().slice(0, 4).toUpperCase()}`;
    }
    const cleanName = sanitizeText(payload.displayName, 36) || existing?.display_name || "Người chơi SportMap";
    assertNoContactLeak([["tên hiển thị nhắn tin", cleanName]]);
    const city = CITY_LABELS[payload.city] ? payload.city : (existing?.city || "hcm");
    const sportId = VALID_SPORTS.has(payload.sportId) ? payload.sportId : (existing?.sport_id || "badminton");
    const discoverable = payload.discoverable !== undefined ? (payload.discoverable ? 1 : 0) : Number(existing?.discoverable || 0);
    const nowMs = Date.now();
    const nowIso = new Date(nowMs).toISOString();
    sql.exec(
      `INSERT OR REPLACE INTO dm_directory (actor_id, friend_code, display_name, city, sport_id, discoverable, last_seen_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      actorId, friendCode, cleanName, city, sportId, discoverable, nowMs, nowIso
    );
    return {
      me: {
        actorId,
        friendCode,
        displayName: cleanName,
        city,
        sportId,
        discoverable: Boolean(discoverable),
        online: true,
      },
    };
  }
  async listRealDmPeers(actorId, qRaw = "") {
    const sql = this.ctx.storage.sql;
    const nowMs = Date.now();
    const qClean = sanitizeText(qRaw, 40);
    const qFold = foldVi(qClean);
    const codeCand = qClean.toUpperCase().replace(/[^A-Z0-9-]/g, "");
    const normalizedCode = codeCand.startsWith("SM-") ? codeCand : codeCand.length === 4 ? `SM-${codeCand}` : "";
    const peersMap = new Map();

    // 1. Exact Friend Code lookup (works even if discoverable = 0 because friend explicitly shared their code!)
    if (normalizedCode) {
      const exactRows = sql.exec("SELECT * FROM dm_directory WHERE friend_code = ? AND actor_id != ? LIMIT 1", normalizedCode, actorId || "").toArray();
      for (const r of exactRows) {
        peersMap.set(r.actor_id, {
          id: r.actor_id,
          friendCode: r.friend_code,
          displayName: r.display_name,
          city: r.city,
          areaLabel: CITY_LABELS[r.city] || r.city,
          sportId: r.sport_id || "badminton",
          subtitle: `Mã ${r.friend_code} · Người chơi thật`,
          online: nowMs - Number(r.last_seen_at || 0) < 120_000,
          matchedByCode: true,
        });
      }
    }

    // 2. Opt-in real humans (discoverable = 1, strictly ZERO seed/bot accounts!)
    const rows = sql.exec(
      "SELECT * FROM dm_directory WHERE discoverable = 1 AND actor_id != ? AND actor_id NOT LIKE 'seed-%' ORDER BY last_seen_at DESC LIMIT 40",
      actorId || ""
    ).toArray();
    for (const r of rows) {
      if (peersMap.has(r.actor_id)) continue;
      const cityLbl = CITY_LABELS[r.city] || r.city;
      const sportLbl = SPORT_META[r.sport_id]?.label || "Thể thao";
      if (qFold && !foldVi(`${r.display_name} ${r.friend_code} ${cityLbl} ${sportLbl}`).includes(qFold)) continue;
      peersMap.set(r.actor_id, {
        id: r.actor_id,
        friendCode: r.friend_code,
        displayName: r.display_name,
        city: r.city,
        areaLabel: cityLbl,
        sportId: r.sport_id || "badminton",
        subtitle: `Mã ${r.friend_code} · ${sportLbl}`,
        online: nowMs - Number(r.last_seen_at || 0) < 120_000,
        matchedByCode: false,
      });
    }

    return { peers: [...peersMap.values()].slice(0, 24) };
  }
  async requestDm(actorId, senderName, payload) { return requestDmSql(this.ctx.storage.sql, actorId, senderName, payload); }
  async listDmThreads(actorId) {
    if (!actorId) return { threads: [], pendingIncoming: 0 };
    const rows = this.ctx.storage.sql.exec(
      "SELECT * FROM dm_threads WHERE (sender_id = ? OR target_id = ?) AND sender_id NOT LIKE 'seed-%' AND target_id NOT LIKE 'seed-%' AND status != 'blocked' ORDER BY updated_at DESC LIMIT 30",
      actorId, actorId
    ).toArray();
    const threads = rows.map((r) => formatDmThreadSql(this.ctx.storage.sql, r, actorId));
    const pendingIncoming = threads.filter((t) => t.canRespond).length;
    return { threads, pendingIncoming };
  }
  async respondDm(actorId, threadId, action) {
    const sql = this.ctx.storage.sql;
    if (!new Set(["accept", "reject", "block"]).has(action)) throw new Error("Thao tác phản hồi không hợp lệ.");
    const th = sql.exec("SELECT * FROM dm_threads WHERE id = ?", threadId).toArray()[0];
    if (!th) throw new Error("Không tìm thấy hội thoại.");
    if (th.sender_id !== actorId && th.target_id !== actorId) throw new Error("Bạn không có quyền thao tác hội thoại này.");
    if (action === "accept" && th.target_id !== actorId) throw new Error("Chỉ người nhận lời mời mới có quyền đồng ý.");
    const nextStatus = action === "accept" ? "accepted" : action === "reject" ? "rejected" : "blocked";
    sql.exec("UPDATE dm_threads SET status = ?, updated_at = ? WHERE id = ?", nextStatus, new Date().toISOString(), threadId);
    if (nextStatus === "accepted") {
      pushNotificationSql(sql, th.sender_id, "dm_accepted", `${th.target_name} đã chấp nhận kết nối`, "Hai bạn có thể trò chuyện hai chiều để chốt lịch ra sân.", { threadId });
    }
    return { thread: formatDmThreadSql(sql, sql.exec("SELECT * FROM dm_threads WHERE id = ?", threadId).one(), actorId) };
  }
  async postDmMessage(actorId, senderName, threadId, payload) {
    const sql = this.ctx.storage.sql;
    if (!checkRateLimitSql(sql, `dm:msg:${actorId}`, 30, 5 * 60 * 1000)) {
      throw new Error("Bạn đang nhắn quá nhanh. Vui lòng chờ giây lát.");
    }
    const body = sanitizeText(payload?.body, 400);
    if (!body) throw new Error("Tin nhắn không được để trống.");
    const th = sql.exec("SELECT * FROM dm_threads WHERE id = ?", threadId).toArray()[0];
    if (!th) throw new Error("Không tìm thấy hội thoại.");
    if (th.sender_id !== actorId && th.target_id !== actorId) throw new Error("Bạn không có quyền nhắn trong hội thoại này.");
    if (th.status !== "accepted") throw new Error("Chỉ mở nhắn tin hai chiều sau khi hai bên đã đồng ý kết nối.");
    const now = new Date().toISOString();
    const cleanSender = sanitizeText(senderName, 36) || "Thành viên SportMap";
    sql.exec(
      "INSERT INTO dm_messages (id, thread_id, sender_id, sender_name, body, created_at) VALUES (?, ?, ?, ?, ?, ?)",
      crypto.randomUUID(), threadId, actorId, cleanSender, body, now
    );
    const otherId = th.sender_id === actorId ? th.target_id : th.sender_id;
    pushNotificationSql(sql, otherId, "dm_message", `Tin nhắn mới từ ${cleanSender}`, body.slice(0, 110), { threadId });
    sql.exec("UPDATE dm_threads SET updated_at = ? WHERE id = ?", now, threadId);
    return { thread: formatDmThreadSql(sql, sql.exec("SELECT * FROM dm_threads WHERE id = ?", threadId).one(), actorId) };
  }
  async submitFeedback(actorId, payload, ipKey) { return submitFeedbackSql(this.ctx.storage.sql, actorId, payload, ipKey); }
  async listMyFeedback(actorId) {
    if (!actorId || actorId === "guest") return { items: [] };
    return {
      items: this.ctx.storage.sql
        .exec("SELECT id, category, message, status, created_at FROM feedback_items WHERE actor_id = ? ORDER BY created_at DESC LIMIT 10", actorId)
        .toArray()
        .map((r) => ({ id: r.id, category: r.category, message: r.message, status: r.status, createdAt: r.created_at })),
    };
  }

  // ---- Per-City Arena Methods ----
  formatGameRow(row, actorId = "") {
    const sql = this.ctx.storage.sql;
    const waitlistCount = Number(sql.exec("SELECT COUNT(*) AS cnt FROM participations WHERE game_id = ? AND is_waitlist = 1", row.id).one().cnt);
    const msgCount = Number(sql.exec("SELECT COUNT(*) AS cnt FROM game_messages WHERE game_id = ?", row.id).one().cnt);
    const expRow = sql.exec("SELECT COUNT(*) AS cnt, COALESCE(SUM(amount_vnd), 0) AS total FROM game_expenses WHERE game_id = ?", row.id).one();
    return {
      id: row.id, city: row.city, sportId: row.sport_id, title: row.title,
      time: row.time_text, shortTime: row.short_time, venue: row.venue, venueId: row.venue_id || "",
      district: row.district || "", lat: row.lat !== null && row.lat !== undefined ? Number(row.lat) : null,
      lng: row.lng !== null && row.lng !== undefined ? Number(row.lng) : null,
      sourceBadge: row.source_badge, format: row.format, level: row.level,
      hostName: row.host_name, hostTrust: row.host_trust,
      hostId: row.host_client_id && row.host_client_id !== "seed-host" ? row.host_client_id : "",
      isHost: Boolean(actorId && row.host_client_id && row.host_client_id === actorId),
      status: row.status || "open", cancelReason: row.cancel_reason || "",
      cancelReasonLabel: CANCEL_REASON_LABELS[row.cancel_reason] || "",
      reason: row.reason, totalSeats: Number(row.total_seats), filledSeats: Number(row.filled_seats),
      waitlistCount, messageCount: msgCount, expenseCount: Number(expRow.cnt), expenseTotalVnd: Number(expRow.total),
      feeNote: row.fee_note, tags: JSON.parse(row.tags_json), selectorLabel: row.selector_label,
      slots: JSON.parse(row.slots_json), revision: Number(row.revision),
      isUserCreated: Boolean(row.is_user_created), createdAt: row.created_at,
    };
  }

  async getBootstrap(city, actorId) {
    await this.ensureSeeded(city);
    const sql = this.ctx.storage.sql;
    const games = sql.exec("SELECT * FROM games WHERE status != 'cancelled' ORDER BY is_user_created DESC, created_at DESC")
      .toArray()
      .map((r) => this.formatGameRow(r, actorId));
    const myParticipations = actorId
      ? sql.exec("SELECT * FROM participations WHERE client_id = ?", actorId).toArray().map((p) => ({
          gameId: p.game_id, slotId: p.slot_id, slotLabel: p.slot_label, seats: Number(p.seats),
          waitlist: Boolean(p.is_waitlist),
          waitlistPosition: p.is_waitlist ? Number(sql.exec("SELECT COUNT(*) AS cnt FROM participations WHERE game_id = ? AND is_waitlist = 1 AND created_at <= ?", p.game_id, p.created_at).one().cnt) : 0,
          needsReconfirmation: Boolean(p.needs_reconfirmation),
          attendanceStatus: p.attendance_status || "pending",
          playerName: p.player_name,
        }))
      : [];
    const myInterests = new Set(actorId ? sql.exec("SELECT intent_id FROM intent_interests WHERE client_id = ?", actorId).toArray().map((r) => r.intent_id) : []);
    const intents = sql.exec("SELECT * FROM intents ORDER BY created_at DESC LIMIT 24").toArray().map((r) => ({
      id: r.id, city: r.city, sportId: r.sport_id, intentType: r.intent_type || "session",
      areaLabel: r.area_label, title: r.title, timeWindow: r.time_window, levelNote: r.level_note,
      creatorName: r.creator_name,
      creatorId: r.creator_client_id && r.creator_client_id !== "seed-host" ? r.creator_client_id : "",
      isCreator: Boolean(actorId && r.creator_client_id && r.creator_client_id === actorId),
      linkedGameId: r.linked_game_id || "", interestCount: Number(r.interest_count),
      interestedByMe: myInterests.has(r.id), createdAt: r.created_at,
    }));
    let profile = null;
    if (actorId) {
      const pr = sql.exec("SELECT * FROM player_profiles WHERE client_id = ?", actorId).toArray()[0];
      if (pr) {
        profile = {
          displayName: pr.display_name, city: pr.city, sports: JSON.parse(pr.sports_json),
          visibility: pr.visibility || "hidden", playCell: pr.play_cell || (PLAY_CELLS[city]?.[0]?.id || ""),
          levelSummary: pr.level_summary || "", scheduleNote: pr.schedule_note || "", bio: pr.bio || "",
          trustRate: Number(pr.trust_rate || 96), sessionsCount: Number(pr.sessions_count || 0), updatedAt: pr.updated_at,
        };
      }
    }
    const venues = (await this.listVenues(city, {})).venues;
    const groups = (await this.listGroups(city, actorId)).groups;
    const venueEvents = (await this.listVenueEvents(city, {}, actorId)).events;
    return {
      city, cityLabel: CITY_LABELS[city] || city, cityCenter: CITY_CENTERS[city] || CITY_CENTERS.hcm,
      playCells: PLAY_CELLS[city] || PLAY_CELLS.hcm, games, venues, groups, venueEvents, myParticipations, intents, profile,
      stats: {
        totalGames: games.length, totalVenues: venues.length, totalGroups: groups.length,
        totalOpenSeats: games.reduce((sum, g) => sum + Math.max(0, g.totalSeats - g.filledSeats), 0),
        totalIntents: intents.length,
      },
    };
  }

  async listVenues(city, query = {}) {
    await this.ensureSeeded(city);
    const sql = this.ctx.storage.sql;
    const sport = VALID_SPORTS.has(query.sport) ? query.sport : "";
    const q = foldVi(query.q || "");
    const coarseLat = roundCoarseCoord(query.lat);
    const coarseLng = roundCoarseCoord(query.lng);
    const radiusKm = [1, 3, 5, 10].includes(Number(query.radiusKm)) ? Number(query.radiusKm) : null;
    const gamesByVenue = new Map(sql.exec("SELECT venue, COUNT(*) AS cnt FROM games WHERE status = 'open' GROUP BY venue").toArray().map((r) => [r.venue, Number(r.cnt)]));
    let list = sql.exec("SELECT * FROM venues WHERE city = ? AND verified = 1 ORDER BY district ASC, name ASC", city).toArray().map((r) => ({
      id: r.id, city: r.city, name: r.name, district: r.district, address: r.address,
      lat: Number(r.lat), lng: Number(r.lng), sports: JSON.parse(r.sports_json),
      venueType: r.venue_type, facilities: r.facilities, openHours: r.open_hours,
      openGameCount: gamesByVenue.get(r.name) || 0,
      distanceKm: coarseLat !== null && coarseLng !== null ? Math.round(haversineKm(coarseLat, coarseLng, Number(r.lat), Number(r.lng)) * 10) / 10 : null,
    }));
    if (sport) list = list.filter((v) => v.sports.includes(sport));
    if (q) list = list.filter((v) => foldVi(v.name).includes(q) || foldVi(v.district).includes(q) || foldVi(v.address).includes(q) || v.sports.some((s) => foldVi(SPORT_META[s]?.label || s).includes(q)));
    if (radiusKm && coarseLat !== null && coarseLng !== null) {
      list = list.filter((v) => v.distanceKm !== null && v.distanceKm <= radiusKm).sort((a, b) => (a.distanceKm ?? 99) - (b.distanceKm ?? 99));
    }
    return { city, coarseCenter: coarseLat !== null && coarseLng !== null ? { lat: coarseLat, lng: coarseLng } : null, radiusKm, venues: list };
  }

  async proposeVenue(city, actorId, payload) {
    await this.ensureSeeded(city);
    const sql = this.ctx.storage.sql;
    if (!checkRateLimitSql(sql, `vprop:${actorId || "guest"}`, 5, 24 * 60 * 60 * 1000)) throw new Error("Bạn đã gửi tối đa 5 đề xuất sân trong ngày.");
    const name = sanitizeText(payload?.name, 100);
    const district = sanitizeText(payload?.district, 60);
    const address = sanitizeText(payload?.address, 140);
    const note = sanitizeText(payload?.note, 220);
    const proposerName = sanitizeText(payload?.proposerName, 40) || "Thành viên SportMap";
    const sports = Array.isArray(payload?.sports) ? [...new Set(payload.sports.filter((s) => VALID_SPORTS.has(s)))].slice(0, 5) : VALID_SPORTS.has(payload?.sportId) ? [payload.sportId] : [];
    if (name.length < 3) throw new Error("Tên sân đề xuất cần ít nhất 3 ký tự.");
    if (district.length < 2) throw new Error("Vui lòng nhập quận/huyện hoặc khu vực.");
    if (sports.length === 0) throw new Error("Vui lòng chọn ít nhất 1 môn thể thao.");
    assertNoContactLeak([["tên sân", name], ["địa chỉ", address], ["ghi chú", note]]);
    const id = `vp_${crypto.randomUUID().slice(0, 8)}`;
    sql.exec(
      "INSERT INTO venue_proposals (id, city, name, district, address, sports_json, note, proposer_id, proposer_name, status, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'pending_review', ?)",
      id, city, name, district, address || `${district}, ${CITY_LABELS[city]}`, JSON.stringify(sports), note, actorId || "guest", proposerName, new Date().toISOString()
    );
    return { proposal: { id, name, district, sports, status: "pending_review", message: "Đã đưa vào hàng đợi kiểm duyệt nguồn sân công cộng (không tự động xuất bản)." } };
  }

  async getSuggestions(city, rawQuery) {
    await this.ensureSeeded(city);
    const sql = this.ctx.storage.sql;
    const q = foldVi(rawQuery || "");
    if (!q) return { sports: Object.values(SPORT_META).slice(0, 5), areas: (PLAY_CELLS[city] || []).slice(0, 4), venues: [], games: [] };
    const sports = Object.values(SPORT_META).filter((s) => foldVi(s.label).includes(q) || s.id.includes(q)).slice(0, 4);
    const areas = (PLAY_CELLS[city] || []).filter((c) => foldVi(c.label).includes(q)).slice(0, 4);
    const venues = sql.exec("SELECT id, name, district, sports_json FROM venues WHERE city = ?", city).toArray()
      .filter((v) => foldVi(v.name).includes(q) || foldVi(v.district).includes(q)).slice(0, 5)
      .map((v) => ({ id: v.id, name: v.name, district: v.district, sports: JSON.parse(v.sports_json) }));
    const games = sql.exec("SELECT id, sport_id, title, venue, short_time FROM games WHERE status = 'open' ORDER BY created_at DESC").toArray()
      .filter((g) => foldVi(g.title).includes(q) || foldVi(g.venue).includes(q)).slice(0, 5)
      .map((g) => ({ id: g.id, sportId: g.sport_id, title: g.title, venue: g.venue, shortTime: g.short_time }));
    return { sports, areas, venues, games };
  }

  async createGame(city, actorId, payload) {
    await this.ensureSeeded(city);
    const sql = this.ctx.storage.sql;
    const sportId = sanitizeText(payload?.sportId, 24);
    if (!VALID_SPORTS.has(sportId)) throw new Error("Môn thể thao không nằm trong danh mục cấu hình 9 môn.");
    const title = sanitizeText(payload?.title, 120);
    const venue = sanitizeText(payload?.venue, 100);
    const timeText = sanitizeText(payload?.timeText, 64);
    const format = sanitizeText(payload?.format, 40) || "Giao lưu";
    const level = sanitizeText(payload?.level, 60) || "Chưa xác định";
    const hostName = sanitizeText(payload?.hostName, 40) || "Chủ kèo SportMap";
    const feeNote = sanitizeText(payload?.feeNote, 80) || "Chia phí ngoài app";
    const totalSeats = Math.max(2, Math.min(30, Math.round(Number(payload?.totalSeats) || 8)));
    const filledSeats = Math.max(1, Math.min(totalSeats - 1, Math.round(Number(payload?.filledSeats) || 1)));
    if (title.length < 4) throw new Error("Tiêu đề kèo cần ít nhất 4 ký tự.");
    if (venue.length < 3) throw new Error("Vui lòng nhập tên sân hoặc điểm hẹn công cộng.");
    if (timeText.length < 3) throw new Error("Vui lòng nhập khung giờ chơi.");
    assertNoContactLeak([["tiêu đề", title], ["địa điểm", venue], ["ghi chú phí", feeNote], ["trình độ", level]]);

    const vMatch = sql.exec("SELECT id, district, lat, lng, venue_type FROM venues WHERE city = ? AND name = ? LIMIT 1", city, venue).toArray()[0];
    const sourceBadge = vMatch ? vMatch.venue_type : sanitizeText(payload?.sourceBadge, 32) || "Chủ kèo tự khai";
    const id = `${city}-${sportId.slice(0, 2)}-${crypto.randomUUID().slice(0, 8)}`;
    const shortTime = (timeText.match(/\d{1,2}:\d{2}/) || [timeText.slice(0, 10)])[0];
    const tags = Array.isArray(payload?.tags) ? payload.tags.map((t) => sanitizeText(t, 24)).filter(Boolean).slice(0, 5) : [format];
    sql.exec(
      `INSERT INTO games (
        id, city, sport_id, title, time_text, short_time, venue, source_badge,
        format, level, host_name, host_trust, reason, total_seats, filled_seats,
        fee_note, tags_json, selector_label, slots_json, revision, is_user_created,
        created_at, host_client_id, status, cancel_reason, venue_id, district, lat, lng
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'Kèo mới tạo · Đang mở nhận', 'Vừa được cộng đồng đăng trên Cloudflare Edge', ?, ?, ?, ?, 'CHỌN SUẤT THAM GIA', ?, 1, 1, ?, ?, 'open', '', ?, ?, ?, ?)`,
      id, city, sportId, title, timeText, shortTime, venue, sourceBadge, format, level, hostName,
      totalSeats, filledSeats, feeNote, JSON.stringify(tags), JSON.stringify(defaultSlotsForSport(sportId, totalSeats)),
      new Date().toISOString(), actorId || "", vMatch?.id || "", vMatch?.district || CITY_LABELS[city] || "",
      vMatch?.lat ?? CITY_CENTERS[city]?.lat ?? null, vMatch?.lng ?? CITY_CENTERS[city]?.lng ?? null
    );
    return { game: this.formatGameRow(sql.exec("SELECT * FROM games WHERE id = ?", id).one(), actorId) };
  }

  async editGame(city, gameId, actorId, payload) {
    await this.ensureSeeded(city);
    const sql = this.ctx.storage.sql;
    const g = sql.exec("SELECT * FROM games WHERE id = ?", gameId).toArray()[0];
    if (!g) throw new Error("Không tìm thấy kèo này.");
    if (!actorId || (g.host_client_id && g.host_client_id !== actorId)) throw new Error("Chỉ chủ kèo mới có quyền cập nhật buổi chơi này.");
    if (g.status === "cancelled") throw new Error("Kèo đã hủy không thể chỉnh sửa.");
    const title = sanitizeText(payload?.title, 120) || g.title;
    const timeText = sanitizeText(payload?.timeText, 64) || g.time_text;
    const venue = sanitizeText(payload?.venue, 100) || g.venue;
    const feeNote = sanitizeText(payload?.feeNote, 80) || g.fee_note;
    const totalSeats = payload?.totalSeats ? Math.max(Number(g.filled_seats), Math.min(30, Math.round(Number(payload.totalSeats)))) : Number(g.total_seats);
    assertNoContactLeak([["tiêu đề", title], ["địa điểm", venue], ["ghi chú phí", feeNote]]);
    const scheduleChanged = timeText !== g.time_text || venue !== g.venue;
    const shortTime = (timeText.match(/\d{1,2}:\d{2}/) || [timeText.slice(0, 10)])[0];
    sql.exec("UPDATE games SET title = ?, time_text = ?, short_time = ?, venue = ?, fee_note = ?, total_seats = ?, revision = revision + 1 WHERE id = ?", title, timeText, shortTime, venue, feeNote, totalSeats, gameId);
    let affectedActors = [];
    if (scheduleChanged) {
      sql.exec("UPDATE participations SET needs_reconfirmation = 1 WHERE game_id = ? AND is_waitlist = 0", gameId);
      affectedActors = sql.exec("SELECT client_id FROM participations WHERE game_id = ? AND is_waitlist = 0", gameId).toArray().map((r) => r.client_id);
    }
    return { game: this.formatGameRow(sql.exec("SELECT * FROM games WHERE id = ?", gameId).one(), actorId), scheduleChanged, affectedActors };
  }

  async cancelGame(city, gameId, actorId, payload) {
    await this.ensureSeeded(city);
    const sql = this.ctx.storage.sql;
    const g = sql.exec("SELECT * FROM games WHERE id = ?", gameId).toArray()[0];
    if (!g) throw new Error("Không tìm thấy kèo này.");
    if (!actorId || (g.host_client_id && g.host_client_id !== actorId)) throw new Error("Chỉ chủ kèo mới có quyền hủy buổi chơi này.");
    const reason = VALID_CANCEL_REASONS.has(payload?.reason) ? payload.reason : "host_emergency";
    sql.exec("UPDATE games SET status = 'cancelled', cancel_reason = ?, revision = revision + 1 WHERE id = ?", reason, gameId);
    const affectedActors = sql.exec("SELECT client_id FROM participations WHERE game_id = ?", gameId).toArray().map((r) => r.client_id);
    return { game: this.formatGameRow(sql.exec("SELECT * FROM games WHERE id = ?", gameId).one(), actorId), affectedActors, reasonLabel: CANCEL_REASON_LABELS[reason] };
  }

  async reconfirmSeat(city, gameId, actorId) {
    await this.ensureSeeded(city);
    const p = this.ctx.storage.sql.exec("SELECT id FROM participations WHERE game_id = ? AND client_id = ?", gameId, actorId).toArray()[0];
    if (!p) throw new Error("Bạn chưa có suất trong kèo này.");
    this.ctx.storage.sql.exec("UPDATE participations SET needs_reconfirmation = 0 WHERE id = ?", p.id);
    return { ok: true, gameId, needsReconfirmation: false };
  }

  async recordAttendance(city, gameId, actorId, payload) {
    await this.ensureSeeded(city);
    const status = VALID_ATTENDANCE.has(payload?.status) ? payload.status : "attended";
    const p = this.ctx.storage.sql.exec("SELECT id FROM participations WHERE game_id = ? AND client_id = ? AND is_waitlist = 0", gameId, actorId).toArray()[0];
    if (!p) throw new Error("Chỉ thành viên đã xác nhận suất mới có thể điểm danh.");
    this.ctx.storage.sql.exec("UPDATE participations SET attendance_status = ? WHERE id = ?", status, p.id);
    if (status === "attended") this.ctx.storage.sql.exec("UPDATE player_profiles SET sessions_count = sessions_count + 1 WHERE client_id = ?", actorId);
    return { ok: true, gameId, attendanceStatus: status };
  }

  async joinGame(city, gameId, actorId, payload) {
    await this.ensureSeeded(city);
    const sql = this.ctx.storage.sql;
    const clientId = actorId || sanitizeText(payload?.clientId, 64);
    const playerName = sanitizeText(payload?.playerName, 40) || "Người chơi SportMap";
    const slotId = sanitizeText(payload?.slotId, 32);
    const requestId = sanitizeText(payload?.requestId, 64) || crypto.randomUUID();
    if (!clientId) throw new Error("Thiếu mã phiên thiết bị.");

    const existingReq = sql.exec("SELECT * FROM participations WHERE request_id = ?", requestId).toArray()[0];
    if (existingReq) {
      return {
        game: this.formatGameRow(sql.exec("SELECT * FROM games WHERE id = ?", gameId).one(), clientId),
        participation: { gameId, slotId: existingReq.slot_id, slotLabel: existingReq.slot_label, seats: Number(existingReq.seats), waitlist: Boolean(existingReq.is_waitlist), needsReconfirmation: Boolean(existingReq.needs_reconfirmation), playerName: existingReq.player_name },
        idempotent: true,
      };
    }
    const g = sql.exec("SELECT * FROM games WHERE id = ?", gameId).toArray()[0];
    if (!g) throw new Error("Không tìm thấy kèo này.");
    if (g.status === "cancelled") throw new Error("Kèo này đã bị hủy.");
    const already = sql.exec("SELECT * FROM participations WHERE game_id = ? AND client_id = ?", gameId, clientId).toArray()[0];
    if (already) {
      return {
        game: this.formatGameRow(g, clientId),
        participation: { gameId, slotId: already.slot_id, slotLabel: already.slot_label, seats: Number(already.seats), waitlist: Boolean(already.is_waitlist), needsReconfirmation: Boolean(already.needs_reconfirmation), playerName: already.player_name },
      };
    }
    const slot = JSON.parse(g.slots_json).find((s) => s.id === slotId && !s.disabled);
    if (!slot) throw new Error("Lựa chọn suất không hợp lệ hoặc đã khóa.");
    const seatsNeeded = Math.max(1, Math.min(2, Number(slot.seats) || 1));
    const goesToWaitlist = Boolean(slot.waitlist) || Math.max(0, Number(g.total_seats) - Number(g.filled_seats)) < seatsNeeded;
    sql.exec(
      "INSERT INTO participations (id, game_id, client_id, player_name, slot_id, slot_label, seats, is_waitlist, request_id, created_at, needs_reconfirmation, attendance_status) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, 'pending')",
      crypto.randomUUID(), gameId, clientId, playerName, slot.id, slot.label, seatsNeeded, goesToWaitlist ? 1 : 0, requestId, new Date().toISOString()
    );
    if (!goesToWaitlist) sql.exec("UPDATE games SET filled_seats = filled_seats + ?, revision = revision + 1 WHERE id = ?", seatsNeeded, gameId);
    const waitlistPosition = goesToWaitlist ? Number(sql.exec("SELECT COUNT(*) AS cnt FROM participations WHERE game_id = ? AND is_waitlist = 1", gameId).one().cnt) : 0;
    return {
      game: this.formatGameRow(sql.exec("SELECT * FROM games WHERE id = ?", gameId).one(), clientId),
      participation: { gameId, slotId: slot.id, slotLabel: slot.label, seats: seatsNeeded, waitlist: goesToWaitlist, waitlistPosition, needsReconfirmation: false, attendanceStatus: "pending", playerName },
    };
  }

  async withdrawGame(city, gameId, actorId, payload) {
    await this.ensureSeeded(city);
    const sql = this.ctx.storage.sql;
    const clientId = actorId || sanitizeText(payload?.clientId, 64);
    if (!clientId) throw new Error("Thiếu mã phiên thiết bị.");
    const part = sql.exec("SELECT * FROM participations WHERE game_id = ? AND client_id = ?", gameId, clientId).toArray()[0];
    if (!part) {
      const gRow = sql.exec("SELECT * FROM games WHERE id = ?", gameId).toArray()[0];
      return { game: gRow ? this.formatGameRow(gRow, clientId) : null, withdrawn: false };
    }
    sql.exec("DELETE FROM participations WHERE id = ?", part.id);
    let promoted = null;
    let promotedActorId = null;
    if (!part.is_waitlist) {
      sql.exec("UPDATE games SET filled_seats = MAX(0, filled_seats - ?), revision = revision + 1 WHERE id = ?", Number(part.seats), gameId);
      const gNow = sql.exec("SELECT * FROM games WHERE id = ?", gameId).one();
      const cand = sql.exec("SELECT * FROM participations WHERE game_id = ? AND is_waitlist = 1 AND seats <= ? ORDER BY created_at ASC LIMIT 1", gameId, Math.max(0, Number(gNow.total_seats) - Number(gNow.filled_seats))).toArray()[0];
      if (cand) {
        sql.exec("UPDATE participations SET is_waitlist = 0 WHERE id = ?", cand.id);
        sql.exec("UPDATE games SET filled_seats = filled_seats + ?, revision = revision + 1 WHERE id = ?", Number(cand.seats), gameId);
        promoted = cand.player_name;
        promotedActorId = cand.client_id;
      }
    }
    return { game: this.formatGameRow(sql.exec("SELECT * FROM games WHERE id = ?", gameId).one(), clientId), withdrawn: true, promoted, promotedActorId };
  }

  async listExpenses(city, gameId) {
    await this.ensureSeeded(city);
    const sql = this.ctx.storage.sql;
    const gRow = sql.exec("SELECT filled_seats FROM games WHERE id = ?", gameId).toArray()[0];
    if (!gRow) throw new Error("Không tìm thấy kèo này.");
    const items = sql.exec("SELECT * FROM game_expenses WHERE game_id = ? ORDER BY created_at ASC", gameId).toArray().map((r) => ({
      id: r.id, gameId: r.game_id, label: r.label, amountVnd: Number(r.amount_vnd), paidBy: r.paid_by, settled: Boolean(r.settled), createdAt: r.created_at,
    }));
    const totalVnd = items.reduce((s, i) => s + i.amountVnd, 0);
    const headcount = Math.max(1, Number(gRow.filled_seats));
    return { gameId, items, totalVnd, headcount, perPersonVnd: Math.round(totalVnd / headcount), disclaimer: "Sổ chia phí chỉ ghi nhận đối chiếu ngoài app · SportMap không thu tiền hay giữ cọc." };
  }

  async addExpense(city, gameId, actorId, payload) {
    await this.ensureSeeded(city);
    const label = sanitizeText(payload?.label, 80);
    const amountVnd = Math.round(Number(payload?.amountVnd));
    const paidBy = sanitizeText(payload?.paidBy, 40) || "Chủ kèo";
    if (label.length < 2) throw new Error("Vui lòng nhập tên khoản chi.");
    if (!Number.isFinite(amountVnd) || amountVnd < 1000 || amountVnd > 50_000_000) throw new Error("Số tiền cần trong khoảng 1.000đ – 50.000.000đ.");
    assertNoContactLeak([["mục chi phí", label], ["người ứng tiền", paidBy]]);
    if (!this.ctx.storage.sql.exec("SELECT id FROM games WHERE id = ?", gameId).toArray().length) throw new Error("Không tìm thấy kèo này.");
    this.ctx.storage.sql.exec(
      "INSERT INTO game_expenses (id, game_id, label, amount_vnd, paid_by, settled, created_by, created_at) VALUES (?, ?, ?, ?, ?, 0, ?, ?)",
      crypto.randomUUID(), gameId, label, amountVnd, paidBy, actorId || "guest", new Date().toISOString()
    );
    return this.listExpenses(city, gameId);
  }

  async toggleExpenseSettled(city, gameId, expenseId) {
    await this.ensureSeeded(city);
    const r = this.ctx.storage.sql.exec("SELECT settled FROM game_expenses WHERE id = ? AND game_id = ?", expenseId, gameId).toArray()[0];
    if (!r) throw new Error("Không tìm thấy khoản chi.");
    this.ctx.storage.sql.exec("UPDATE game_expenses SET settled = ? WHERE id = ?", r.settled ? 0 : 1, expenseId);
    return this.listExpenses(city, gameId);
  }

  async listMessages(city, gameId) {
    await this.ensureSeeded(city);
    return {
      messages: this.ctx.storage.sql
        .exec("SELECT id, game_id, sender_name, body, created_at FROM game_messages WHERE game_id = ? ORDER BY created_at ASC LIMIT 50", gameId)
        .toArray()
        .map((r) => ({ id: r.id, gameId: r.game_id, senderName: r.sender_name, body: r.body, createdAt: r.created_at })),
    };
  }

  async postMessage(city, gameId, actorId, payload) {
    await this.ensureSeeded(city);
    const body = sanitizeText(payload?.body, 400);
    if (!body) throw new Error("Tin nhắn không được để trống.");
    assertNoContactLeak([["tin nhắn công khai", body]]);
    if (!this.ctx.storage.sql.exec("SELECT id FROM games WHERE id = ?", gameId).toArray().length) throw new Error("Không tìm thấy kèo này.");
    const id = crypto.randomUUID();
    const senderName = sanitizeText(payload?.senderName, 36) || "Thành viên SportMap";
    const now = new Date().toISOString();
    this.ctx.storage.sql.exec("INSERT INTO game_messages (id, game_id, client_id, sender_name, body, created_at) VALUES (?, ?, ?, ?, ?, ?)", id, gameId, actorId || "anon", senderName, body, now);
    return { message: { id, gameId, senderName, body, createdAt: now } };
  }

  async createIntent(city, actorId, payload) {
    await this.ensureSeeded(city);
    const sportId = sanitizeText(payload?.sportId, 24);
    if (!VALID_SPORTS.has(sportId)) throw new Error("Môn thể thao không hợp lệ.");
    const intentType = VALID_INTENT_TYPES.has(payload?.intentType) ? payload.intentType : "session";
    const title = sanitizeText(payload?.title, 110);
    const areaLabel = sanitizeText(payload?.areaLabel, 50) || CITY_LABELS[city] || city;
    const timeWindow = sanitizeText(payload?.timeWindow, 50) || "Linh hoạt cuối tuần";
    const levelNote = sanitizeText(payload?.levelNote, 50) || "Giao lưu mọi trình độ";
    const creatorName = sanitizeText(payload?.creatorName, 36) || "Thành viên SportMap";
    const clientId = actorId || sanitizeText(payload?.clientId, 64);
    if (title.length < 4) throw new Error("Nội dung lời rủ cần ít nhất 4 ký tự.");
    assertNoContactLeak([["lời rủ", title], ["khu vực", areaLabel]]);
    const id = `${city}-intent-${crypto.randomUUID().slice(0, 8)}`;
    const now = new Date().toISOString();
    this.ctx.storage.sql.exec(
      "INSERT INTO intents (id, city, sport_id, area_label, title, time_window, level_note, creator_name, interest_count, created_at, intent_type, creator_client_id, linked_game_id) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 1, ?, ?, ?, '')",
      id, city, sportId, areaLabel, title, timeWindow, levelNote, creatorName, now, intentType, clientId || ""
    );
    if (clientId) this.ctx.storage.sql.exec("INSERT OR IGNORE INTO intent_interests (intent_id, client_id, created_at) VALUES (?, ?, ?)", id, clientId, now);
    return { intent: { id, city, sportId, intentType, areaLabel, title, timeWindow, levelNote, creatorName, isCreator: true, linkedGameId: "", interestCount: 1, interestedByMe: true, createdAt: now } };
  }

  async toggleIntentInterest(city, intentId, actorId, payload) {
    await this.ensureSeeded(city);
    const sql = this.ctx.storage.sql;
    const clientId = actorId || sanitizeText(payload?.clientId, 64);
    if (!clientId) throw new Error("Thiếu mã phiên thiết bị.");
    if (!sql.exec("SELECT id FROM intents WHERE id = ?", intentId).toArray().length) throw new Error("Không tìm thấy lời rủ.");
    const exists = sql.exec("SELECT 1 FROM intent_interests WHERE intent_id = ? AND client_id = ?", intentId, clientId).toArray().length > 0;
    if (exists) {
      sql.exec("DELETE FROM intent_interests WHERE intent_id = ? AND client_id = ?", intentId, clientId);
      sql.exec("UPDATE intents SET interest_count = MAX(1, interest_count - 1) WHERE id = ?", intentId);
    } else {
      sql.exec("INSERT INTO intent_interests (intent_id, client_id, created_at) VALUES (?, ?, ?)", intentId, clientId, new Date().toISOString());
      sql.exec("UPDATE intents SET interest_count = interest_count + 1 WHERE id = ?", intentId);
    }
    return { intentId, interestCount: Number(sql.exec("SELECT interest_count FROM intents WHERE id = ?", intentId).one().interest_count), interestedByMe: !exists };
  }

  async convertIntentToGame(city, intentId, actorId, payload) {
    await this.ensureSeeded(city);
    const sql = this.ctx.storage.sql;
    const intent = sql.exec("SELECT * FROM intents WHERE id = ?", intentId).toArray()[0];
    if (!intent) throw new Error("Không tìm thấy lời rủ.");
    if (intent.linked_game_id) throw new Error("Lời rủ này đã được chuyển thành kèo công khai.");
    const venue = sanitizeText(payload?.venue, 100);
    if (venue.length < 3) throw new Error("Cần nhập sân công cộng hoặc điểm hẹn để chốt kèo.");
    const { game } = await this.createGame(city, actorId, {
      sportId: intent.sport_id, title: intent.title, venue,
      timeText: sanitizeText(payload?.timeText, 64) || intent.time_window,
      format: intent.intent_type === "sparring" ? "Cáp giao hữu" : "Giao lưu",
      level: intent.level_note, hostName: sanitizeText(payload?.hostName, 40) || intent.creator_name,
      feeNote: sanitizeText(payload?.feeNote, 80) || "Chia phí ngoài app",
      totalSeats: Math.max(2, Math.min(30, Number(payload?.totalSeats) || 8)),
    });
    sql.exec("UPDATE intents SET linked_game_id = ? WHERE id = ?", game.id, intentId);
    const interestedActors = sql.exec("SELECT client_id FROM intent_interests WHERE intent_id = ?", intentId).toArray().map((r) => r.client_id);
    return { game, intentId, interestedActors };
  }

  async saveProfile(city, actorId, payload) {
    await this.ensureSeeded(city);
    const sql = this.ctx.storage.sql;
    const clientId = actorId || sanitizeText(payload?.clientId, 64);
    if (!clientId) throw new Error("Thiếu mã phiên thiết bị.");
    const displayName = sanitizeText(payload?.displayName, 36) || "Người chơi SportMap";
    const sports = Array.isArray(payload?.sports) ? [...new Set(payload.sports.filter((s) => VALID_SPORTS.has(s)))].slice(0, 5) : [];
    if (sports.length === 0) throw new Error("Cần chọn từ 1 đến 5 môn thể thao.");
    const visibility = VALID_VISIBILITIES.has(payload?.visibility) ? payload.visibility : "hidden";
    const validCells = new Set((PLAY_CELLS[city] || []).map((c) => c.id));
    const playCell = validCells.has(payload?.playCell) ? payload.playCell : (PLAY_CELLS[city]?.[0]?.id || "");
    const levelSummary = sanitizeText(payload?.levelSummary, 80);
    const scheduleNote = sanitizeText(payload?.scheduleNote, 80);
    const bio = sanitizeText(payload?.bio, 180);
    assertNoContactLeak([["tên hiển thị", displayName], ["giới thiệu", bio], ["lịch rảnh", scheduleNote]]);
    const prev = sql.exec("SELECT play_cell FROM player_profiles WHERE client_id = ?", clientId).toArray()[0];
    if (visibility === "hidden" || (prev && prev.play_cell && prev.play_cell !== playCell)) {
      sql.exec("DELETE FROM ready_radar WHERE actor_id = ?", clientId);
    }
    const now = new Date().toISOString();
    sql.exec(
      `INSERT INTO player_profiles (client_id, display_name, city, sports_json, updated_at, visibility, play_cell, level_summary, schedule_note, bio, trust_rate, sessions_count)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 96, 0)
       ON CONFLICT(client_id) DO UPDATE SET display_name=excluded.display_name, city=excluded.city, sports_json=excluded.sports_json, updated_at=excluded.updated_at, visibility=excluded.visibility, play_cell=excluded.play_cell, level_summary=excluded.level_summary, schedule_note=excluded.schedule_note, bio=excluded.bio`,
      clientId, displayName, city, JSON.stringify(sports), now, visibility, playCell, levelSummary, scheduleNote, bio
    );
    return { profile: { displayName, city, sports, visibility, playCell, levelSummary, scheduleNote, bio, updatedAt: now } };
  }

  async listPlayers(city, actorId, query = {}) {
    await this.ensureSeeded(city);
    const sql = this.ctx.storage.sql;
    const sport = VALID_SPORTS.has(query.sport) ? query.sport : "";
    const cellFilter = sanitizeText(query.playCell, 32);
    const cellMap = new Map((PLAY_CELLS[city] || []).map((c) => [c.id, c.label]));
    const nowMs = Date.now();
    sql.exec("DELETE FROM radar_grants WHERE expires_at <= ?", nowMs);
    const filtered = sql.exec("SELECT * FROM player_profiles WHERE city = ? AND visibility != 'hidden' ORDER BY sessions_count DESC, updated_at DESC", city).toArray().filter((r) => {
      if (r.client_id === actorId) return false;
      const sp = JSON.parse(r.sports_json);
      return (!sport || sp.includes(sport)) && (!cellFilter || r.play_cell === cellFilter);
    });
    const players = filtered.filter((r) => r.visibility === "profile").slice(0, 24).map((r) => ({
      id: r.client_id, displayName: r.display_name, visibility: "profile", sports: JSON.parse(r.sports_json),
      playCell: r.play_cell, playCellLabel: cellMap.get(r.play_cell) || CITY_LABELS[city],
      levelSummary: r.level_summary || "Giao lưu phong trào", scheduleNote: r.schedule_note || "Linh hoạt tối & cuối tuần",
      bio: r.bio || "", trustRate: Number(r.trust_rate || 96), sessionsCount: Number(r.sessions_count || 0),
    }));
    const buckets = new Map();
    for (const r of filtered.filter((x) => x.visibility === "area")) {
      const k = r.play_cell || "default";
      if (!buckets.has(k)) buckets.set(k, []);
      buckets.get(k).push(r);
    }
    const anonymousClusters = [];
    for (const [cellId, members] of buckets.entries()) {
      if (members.length >= AREA_GROUP_THRESHOLD) {
        const pick = members[0];
        const grantToken = `gr_${crypto.randomUUID().slice(0, 12)}`;
        sql.exec("INSERT INTO radar_grants (grant_token, target_id, target_label, sport_id, play_cell, expires_at) VALUES (?, ?, ?, ?, ?, ?)", grantToken, pick.client_id, `Bạn chơi ẩn danh · ${cellMap.get(cellId) || CITY_LABELS[city]}`, sport || JSON.parse(pick.sports_json)[0] || "badminton", cellId, nowMs + GRANT_TTL_MS);
        anonymousClusters.push({ playCell: cellId, playCellLabel: cellMap.get(cellId) || CITY_LABELS[city], count: members.length, grantToken, targetId: pick.client_id, expiresInSec: 20 });
      }
    }
    return { city, playCells: PLAY_CELLS[city] || [], players, anonymousClusters };
  }

  async listDmPeers(city, actorId, qRaw = "") {
    await this.ensureSeeded(city);
    const sql = this.ctx.storage.sql;
    const q = foldVi(qRaw);
    const cellMap = new Map((PLAY_CELLS[city] || []).map((c) => [c.id, c.label]));
    const peersMap = new Map();

    // 1. Public opt-in player profiles (strictly visibility='profile'; hidden profiles NEVER exposed)
    const profiles = sql.exec(
      "SELECT client_id, display_name, sports_json, play_cell, level_summary, schedule_note FROM player_profiles WHERE city = ? AND visibility = 'profile' ORDER BY sessions_count DESC, updated_at DESC LIMIT 36",
      city
    ).toArray();
    for (const r of profiles) {
      if (r.client_id === actorId) continue;
      const sports = JSON.parse(r.sports_json || '["badminton"]');
      peersMap.set(r.client_id, {
        id: r.client_id,
        displayName: r.display_name,
        sportId: sports[0] || "badminton",
        sports,
        areaLabel: cellMap.get(r.play_cell) || CITY_LABELS[city],
        subtitle: r.level_summary || r.schedule_note || "Bạn chơi công khai",
        kind: r.client_id.startsWith("seed-") ? "community" : "member",
      });
    }

    // 2. Real members hosting open public games in this city (public host name only)
    const hostRows = sql.exec(
      "SELECT DISTINCT host_client_id, host_name, sport_id, district FROM games WHERE city = ? AND status = 'open' AND host_client_id != 'seed-host' ORDER BY created_at DESC LIMIT 20",
      city
    ).toArray();
    for (const h of hostRows) {
      if (!h.host_client_id || h.host_client_id === actorId || peersMap.has(h.host_client_id)) continue;
      peersMap.set(h.host_client_id, {
        id: h.host_client_id,
        displayName: h.host_name || "Chủ kèo SportMap",
        sportId: h.sport_id || "badminton",
        sports: [h.sport_id || "badminton"],
        areaLabel: h.district || CITY_LABELS[city],
        subtitle: `Chủ kèo ${SPORT_META[h.sport_id]?.label || ""}`.trim(),
        kind: "host",
      });
    }

    let peers = [...peersMap.values()];
    if (q) {
      peers = peers.filter((p) =>
        foldVi(`${p.displayName} ${p.areaLabel} ${p.subtitle} ${(p.sports || []).map((s) => SPORT_META[s]?.label || s).join(" ")}`).includes(q)
      );
    }
    return { city, peers: peers.slice(0, 24) };
  }

  async toggleRadar(city, actorId, payload) {
    await this.ensureSeeded(city);
    if (!actorId) throw new Error("Thiếu thông tin phiên người dùng.");
    const sql = this.ctx.storage.sql;
    const nowMs = Date.now();
    sql.exec("DELETE FROM ready_radar WHERE expires_at <= ?", nowMs);
    if (!payload?.active) {
      sql.exec("DELETE FROM ready_radar WHERE actor_id = ?", actorId);
      return this.scanRadar(city, actorId, payload?.sportId, payload?.playCell);
    }
    const sportId = VALID_SPORTS.has(payload?.sportId) ? payload.sportId : "badminton";
    const validCells = new Set((PLAY_CELLS[city] || []).map((c) => c.id));
    const playCell = validCells.has(payload?.playCell) ? payload.playCell : (PLAY_CELLS[city]?.[0]?.id || "");
    sql.exec("INSERT OR REPLACE INTO ready_radar (actor_id, city, sport_id, play_cell, expires_at, created_at) VALUES (?, ?, ?, ?, ?, ?)", actorId, city, sportId, playCell, nowMs + RADAR_TTL_MS, new Date(nowMs).toISOString());
    return this.scanRadar(city, actorId, sportId, playCell);
  }

  async scanRadar(city, actorId, sportIdRaw = "", playCellRaw = "") {
    await this.ensureSeeded(city);
    const sql = this.ctx.storage.sql;
    const nowMs = Date.now();
    sql.exec("DELETE FROM ready_radar WHERE expires_at <= ?", nowMs);
    const mine = actorId ? sql.exec("SELECT * FROM ready_radar WHERE actor_id = ?", actorId).toArray()[0] || null : null;
    const sportId = VALID_SPORTS.has(sportIdRaw) ? sportIdRaw : mine?.sport_id || "badminton";
    const playCell = playCellRaw || mine?.play_cell || PLAY_CELLS[city]?.[0]?.id || "";
    const cellLabel = (PLAY_CELLS[city] || []).find((c) => c.id === playCell)?.label || CITY_LABELS[city];
    const activeCount = Number(sql.exec("SELECT COUNT(*) AS cnt FROM ready_radar WHERE city = ? AND sport_id = ? AND play_cell = ? AND expires_at > ?", city, sportId, playCell, nowMs).one().cnt);
    const thresholdMet = activeCount >= RADAR_GROUP_THRESHOLD;
    return {
      city, sportId, playCell, playCellLabel: cellLabel,
      myRadar: mine ? { active: true, sportId: mine.sport_id, playCell: mine.play_cell, expiresAt: Number(mine.expires_at), remainingMinutes: Math.max(1, Math.ceil((Number(mine.expires_at) - nowMs) / 60000)) } : { active: false },
      groupSignal: {
        threshold: RADAR_GROUP_THRESHOLD, thresholdMet, signalCount: thresholdMet ? activeCount : 0,
        message: thresholdMet ? `Đạt ngưỡng nhóm (≥ ${RADAR_GROUP_THRESHOLD} người đang rảnh) tại ${cellLabel} — đăng Lời rủ chốt sân ngay!` : `Chưa đạt ngưỡng ẩn danh nhóm (${RADAR_GROUP_THRESHOLD} người) tại ${cellLabel}. Radar không hiển thị cá nhân lẻ.`,
      },
    };
  }

  async listGroups(city, actorId) {
    await this.ensureSeeded(city);
    const sql = this.ctx.storage.sql;
    const myMap = new Map(actorId ? sql.exec("SELECT * FROM group_members WHERE actor_id = ?", actorId).toArray().map((m) => [m.group_id, { joined: true, rsvped: Boolean(m.rsvped) }]) : []);
    return {
      groups: sql.exec("SELECT * FROM sport_groups WHERE city = ? ORDER BY created_at DESC", city).toArray().map((r) => {
        const mem = myMap.get(r.id) || { joined: false, rsvped: false };
        return {
          id: r.id, city: r.city, sportId: r.sport_id, name: r.name, area: r.area, schedule: r.schedule,
          venue: r.venue, level: r.level, note: r.note, maxRsvp: Number(r.max_rsvp),
          memberCount: Number(r.member_count), rsvpCount: Number(r.rsvp_count), joinCode: r.join_code,
          isOwner: Boolean(actorId && r.owner_id === actorId), joinedByMe: mem.joined, rsvpedByMe: mem.rsvped, createdAt: r.created_at,
        };
      }),
    };
  }

  async createGroup(city, actorId, payload) {
    await this.ensureSeeded(city);
    const sportId = VALID_SPORTS.has(payload?.sportId) ? payload.sportId : "";
    if (!sportId) throw new Error("Vui lòng chọn môn thể thao hợp lệ.");
    const name = sanitizeText(payload?.name, 80);
    const schedule = sanitizeText(payload?.schedule, 70);
    const area = sanitizeText(payload?.area, 50) || CITY_LABELS[city];
    const venue = sanitizeText(payload?.venue, 100);
    const note = sanitizeText(payload?.note, 180);
    if (name.length < 3) throw new Error("Tên nhóm/CLB cần ít nhất 3 ký tự.");
    if (schedule.length < 3) throw new Error("Vui lòng nhập lịch sinh hoạt hàng tuần.");
    assertNoContactLeak([["tên nhóm", name], ["địa điểm", venue], ["mô tả nhóm", note]]);
    const id = `${city}-grp-${crypto.randomUUID().slice(0, 8)}`;
    const joinCode = `SM-${crypto.randomUUID().slice(0, 5).toUpperCase()}`;
    const now = new Date().toISOString();
    this.ctx.storage.sql.exec(
      "INSERT INTO sport_groups (id, city, sport_id, name, area, schedule, venue, level, note, max_rsvp, member_count, rsvp_count, owner_id, join_code, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, 1, ?, ?, ?)",
      id, city, sportId, name, area, schedule, venue || area, sanitizeText(payload?.level, 50) || "Giao lưu phong trào", note || "Sinh hoạt đều hàng tuần trên SportMap.", Math.max(4, Math.min(40, Math.round(Number(payload?.maxRsvp) || 14))), actorId || "", joinCode, now
    );
    if (actorId) this.ctx.storage.sql.exec("INSERT OR IGNORE INTO group_members (group_id, actor_id, member_name, rsvped, joined_at) VALUES (?, ?, ?, 1, ?)", id, actorId, sanitizeText(payload?.ownerName, 40) || "Chủ nhóm SportMap", now);
    const list = await this.listGroups(city, actorId);
    return { group: list.groups.find((g) => g.id === id), groups: list.groups };
  }

  async toggleGroupJoin(city, groupId, actorId, payload) {
    await this.ensureSeeded(city);
    const sql = this.ctx.storage.sql;
    if (!actorId) throw new Error("Thiếu thông tin người dùng.");
    if (!sql.exec("SELECT id FROM sport_groups WHERE id = ?", groupId).toArray().length) throw new Error("Không tìm thấy nhóm/CLB.");
    const ex = sql.exec("SELECT * FROM group_members WHERE group_id = ? AND actor_id = ?", groupId, actorId).toArray()[0];
    if (ex) {
      sql.exec("DELETE FROM group_members WHERE group_id = ? AND actor_id = ?", groupId, actorId);
      sql.exec("UPDATE sport_groups SET member_count = MAX(1, member_count - 1), rsvp_count = MAX(0, rsvp_count - ?) WHERE id = ?", ex.rsvped ? 1 : 0, groupId);
    } else {
      sql.exec("INSERT INTO group_members (group_id, actor_id, member_name, rsvped, joined_at) VALUES (?, ?, ?, 0, ?)", groupId, actorId, sanitizeText(payload?.memberName, 40) || "Thành viên SportMap", new Date().toISOString());
      sql.exec("UPDATE sport_groups SET member_count = member_count + 1 WHERE id = ?", groupId);
    }
    const list = await this.listGroups(city, actorId);
    return { group: list.groups.find((x) => x.id === groupId), groups: list.groups };
  }

  async toggleGroupRsvp(city, groupId, actorId, payload) {
    await this.ensureSeeded(city);
    const sql = this.ctx.storage.sql;
    if (!actorId) throw new Error("Thiếu thông tin người dùng.");
    const g = sql.exec("SELECT * FROM sport_groups WHERE id = ?", groupId).toArray()[0];
    if (!g) throw new Error("Không tìm thấy nhóm/CLB.");
    const ex = sql.exec("SELECT * FROM group_members WHERE group_id = ? AND actor_id = ?", groupId, actorId).toArray()[0];
    if (!ex) {
      if (Number(g.rsvp_count) >= Number(g.max_rsvp)) throw new Error("Buổi định kỳ tuần này đã đủ suất RSVP.");
      sql.exec("INSERT INTO group_members (group_id, actor_id, member_name, rsvped, joined_at) VALUES (?, ?, ?, 1, ?)", groupId, actorId, sanitizeText(payload?.memberName, 40) || "Thành viên SportMap", new Date().toISOString());
      sql.exec("UPDATE sport_groups SET member_count = member_count + 1, rsvp_count = rsvp_count + 1 WHERE id = ?", groupId);
    } else if (ex.rsvped) {
      sql.exec("UPDATE group_members SET rsvped = 0 WHERE group_id = ? AND actor_id = ?", groupId, actorId);
      sql.exec("UPDATE sport_groups SET rsvp_count = MAX(0, rsvp_count - 1) WHERE id = ?", groupId);
    } else {
      if (Number(g.rsvp_count) >= Number(g.max_rsvp)) throw new Error("Buổi định kỳ tuần này đã đủ suất RSVP.");
      sql.exec("UPDATE group_members SET rsvped = 1 WHERE group_id = ? AND actor_id = ?", groupId, actorId);
      sql.exec("UPDATE sport_groups SET rsvp_count = rsvp_count + 1 WHERE id = ?", groupId);
    }
    const list = await this.listGroups(city, actorId);
    return { group: list.groups.find((x) => x.id === groupId), groups: list.groups };
  }

  async getMyActivity(city, actorId) {
    await this.ensureSeeded(city);
    const sql = this.ctx.storage.sql;
    if (!actorId) return { hosted: [], joined: [], waitlisted: [], groups: [], recommendations: [] };
    const hosted = sql.exec("SELECT * FROM games WHERE host_client_id = ? ORDER BY created_at DESC LIMIT 20", actorId).toArray().map((r) => this.formatGameRow(r, actorId));
    const partRows = sql.exec("SELECT p.*, g.title, g.sport_id, g.time_text, g.venue, g.status, g.total_seats, g.filled_seats, g.revision FROM participations p JOIN games g ON g.id = p.game_id WHERE p.client_id = ? ORDER BY p.created_at DESC", actorId).toArray();
    const joined = [];
    const waitlisted = [];
    for (const p of partRows) {
      const item = { gameId: p.game_id, sportId: p.sport_id, title: p.title, time: p.time_text, venue: p.venue, gameStatus: p.status || "open", slotLabel: p.slot_label, seats: Number(p.seats), totalSeats: Number(p.total_seats), filledSeats: Number(p.filled_seats), revision: Number(p.revision), needsReconfirmation: Boolean(p.needs_reconfirmation), attendanceStatus: p.attendance_status || "pending" };
      if (p.is_waitlist) waitlisted.push(item); else joined.push(item);
    }
    const myGroups = (await this.listGroups(city, actorId)).groups.filter((g) => g.joinedByMe || g.isOwner);
    const prof = sql.exec("SELECT sports_json FROM player_profiles WHERE client_id = ?", actorId).toArray()[0];
    const mySports = prof ? JSON.parse(prof.sports_json) : ["badminton", "pickleball"];
    const joinedIds = new Set(partRows.map((p) => p.game_id));
    const recommendations = sql.exec("SELECT * FROM games WHERE status = 'open' AND filled_seats < total_seats ORDER BY created_at DESC").toArray()
      .filter((g) => !joinedIds.has(g.id) && mySports.includes(g.sport_id)).slice(0, 6)
      .map((g) => ({ ...this.formatGameRow(g, actorId), matchReason: `Khớp môn ${SPORT_META[g.sport_id]?.label || g.sport_id} trong hồ sơ · Còn ${Number(g.total_seats) - Number(g.filled_seats)} suất` }));
    return { hosted, joined, waitlisted, groups: myGroups, recommendations };
  }

  async submitReport(city, actorId, payload) {
    await this.ensureSeeded(city);
    const sql = this.ctx.storage.sql;
    const reporter = actorId || "anon";
    if (!checkRateLimitSql(sql, `rpt:${reporter}`, 5, 24 * 60 * 60 * 1000)) throw new Error("Bạn đã đạt giới hạn 5 báo cáo an toàn trong 24 giờ.");
    const targetType = ["game", "player", "message", "group"].includes(payload?.targetType) ? payload.targetType : "game";
    const targetId = sanitizeText(payload?.targetId, 64);
    if (!targetId) throw new Error("Thiếu mã đối tượng cần báo cáo.");
    let snapshot = { targetType, targetId };
    if (targetType === "game") {
      const row = sql.exec("SELECT id, title, venue, time_text, host_name FROM games WHERE id = ?", targetId).toArray()[0];
      if (row) snapshot = row;
    } else if (targetType === "player") {
      const row = sql.exec("SELECT client_id, display_name, play_cell, bio FROM player_profiles WHERE client_id = ?", targetId).toArray()[0];
      if (row) snapshot = row;
    }
    const id = `rpt_${crypto.randomUUID().slice(0, 8)}`;
    sql.exec("INSERT INTO safety_reports (id, reporter_id, target_type, target_id, reason, detail, snapshot_json, status, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, 'open', ?)", id, reporter, targetType, targetId, sanitizeText(payload?.reason, 60) || "inappropriate", sanitizeText(payload?.detail, 400), JSON.stringify(snapshot), new Date().toISOString());
    return { reportId: id, status: "open", message: "Đã ghi nhận báo cáo an toàn kèm bằng chứng máy chủ." };
  }

  async getGameForIcs(city, gameId) {
    await this.ensureSeeded(city);
    const row = this.ctx.storage.sql.exec("SELECT * FROM games WHERE id = ?", gameId).toArray()[0];
    return row ? this.formatGameRow(row) : null;
  }

  // ---- Verified Partner & Admin Venue Events ----
  formatVenueEventRow(r, viewerId = "", isAdmin = false) {
    return {
      id: r.id,
      city: r.city,
      venueId: r.venue_id || "",
      venueName: r.venue_name,
      sportId: r.sport_id,
      sportLabel: SPORT_META[r.sport_id]?.label || r.sport_id,
      eventType: r.event_type || "open_play",
      eventTypeLabel: EVENT_TYPE_LABELS[r.event_type] || "Sự kiện sân",
      title: r.title,
      timeWindow: r.time_window,
      feeNote: r.fee_note || "",
      description: r.description,
      organizerId: r.organizer_id && r.organizer_id !== "seed-partner" ? r.organizer_id : "",
      organizerName: r.organizer_name,
      organizerBadge: r.organizer_badge || "Đối tác sân chính thức",
      canEdit: Boolean(isAdmin || (viewerId && r.organizer_id === viewerId)),
      status: r.status || "active",
      createdAt: r.created_at,
      updatedAt: r.updated_at,
    };
  }

  async listVenueEvents(city, filters = {}, viewerId = "", isAdmin = false) {
    await this.ensureSeeded(city);
    const rows = this.ctx.storage.sql
      .exec("SELECT * FROM venue_events WHERE city = ? AND status = 'active' ORDER BY updated_at DESC, created_at DESC LIMIT 40", city)
      .toArray();
    const sport = VALID_SPORTS.has(filters?.sport) ? filters.sport : "";
    const venueId = sanitizeText(filters?.venueId, 64);
    const events = rows
      .filter((r) => (!sport || r.sport_id === sport) && (!venueId || r.venue_id === venueId))
      .map((r) => this.formatVenueEventRow(r, viewerId, isAdmin));
    return { city, events };
  }

  async createVenueEvent(city, authUser, payload) {
    await this.ensureSeeded(city);
    if (!authUser || (authUser.role !== "partner" && authUser.role !== "admin")) {
      throw new Error("FORBIDDEN: Chỉ Bên hợp tác được Admin gắn mác Đối tác sân (hoặc Admin) mới được đăng sự kiện sân.");
    }
    const sql = this.ctx.storage.sql;
    if (!checkRateLimitSql(sql, `ve:create:${authUser.id}`, 20, 60 * 60 * 1000)) {
      throw new Error("Bạn thao tác quá nhanh. Vui lòng thử lại sau ít phút.");
    }
    const sportId = VALID_SPORTS.has(payload?.sportId) ? payload.sportId : "badminton";
    const eventType = VALID_EVENT_TYPES.has(payload?.eventType) ? payload.eventType : "open_play";
    const title = sanitizeText(payload?.title, 120);
    const venueName = sanitizeText(payload?.venueName, 100) || authUser.partnerVenueName || "";
    const venueId = sanitizeText(payload?.venueId, 64) || authUser.partnerVenueId || "";
    const timeWindow = sanitizeText(payload?.timeWindow, 72);
    const feeNote = sanitizeText(payload?.feeNote, 90);
    const description = sanitizeText(payload?.description, 380);
    if (title.length < 4) throw new Error("Tiêu đề sự kiện sân cần ít nhất 4 ký tự.");
    if (venueName.length < 2) throw new Error("Vui lòng chọn hoặc nhập tên sân tổ chức sự kiện.");
    if (timeWindow.length < 3) throw new Error("Vui lòng nhập thời gian diễn ra sự kiện.");
    if (description.length < 6) throw new Error("Vui lòng nhập mô tả ngắn về sự kiện sân.");
    assertNoContactLeak([
      ["tiêu đề sự kiện", title],
      ["tên sân", venueName],
      ["ghi chú phí/ưu đãi", feeNote],
      ["mô tả sự kiện", description],
    ]);
    const id = `ev_${city}_${crypto.randomUUID().slice(0, 8)}`;
    const now = new Date().toISOString();
    const organizerBadge =
      authUser.role === "admin"
        ? sanitizeText(payload?.organizerBadge, 48) || "Ban Quản trị SportMap"
        : authUser.partnerBadge || "Đối tác sân chính thức";
    sql.exec(
      `INSERT INTO venue_events (id, city, venue_id, venue_name, sport_id, event_type, title, time_window, fee_note, description, organizer_id, organizer_name, organizer_badge, status, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'active', ?, ?)`,
      id, city, venueId, venueName, sportId, eventType, title, timeWindow, feeNote || "Xem chi tiết trực tiếp tại sân", description,
      authUser.id, authUser.displayName, organizerBadge, now, now
    );
    const row = sql.exec("SELECT * FROM venue_events WHERE id = ?", id).one();
    const list = await this.listVenueEvents(city, {}, authUser.id, authUser.role === "admin");
    return { event: this.formatVenueEventRow(row, authUser.id, authUser.role === "admin"), events: list.events };
  }

  async editVenueEvent(city, eventId, authUser, payload) {
    await this.ensureSeeded(city);
    if (!authUser || (authUser.role !== "partner" && authUser.role !== "admin")) {
      throw new Error("FORBIDDEN: Chỉ Đối tác sân hoặc Admin mới có quyền cập nhật sự kiện sân.");
    }
    const sql = this.ctx.storage.sql;
    const row = sql.exec("SELECT * FROM venue_events WHERE id = ? AND city = ?", eventId, city).toArray()[0];
    if (!row) throw new Error("Không tìm thấy sự kiện sân này.");
    if (authUser.role !== "admin" && row.organizer_id !== authUser.id) {
      throw new Error("FORBIDDEN: Bạn chỉ có thể chỉnh sửa sự kiện sân do chính tài khoản của bạn đăng.");
    }
    const title = sanitizeText(payload?.title, 120) || row.title;
    const venueName = sanitizeText(payload?.venueName, 100) || row.venue_name;
    const venueId = payload?.venueId !== undefined ? sanitizeText(payload.venueId, 64) : row.venue_id;
    const sportId = VALID_SPORTS.has(payload?.sportId) ? payload.sportId : row.sport_id;
    const eventType = VALID_EVENT_TYPES.has(payload?.eventType) ? payload.eventType : row.event_type;
    const timeWindow = sanitizeText(payload?.timeWindow, 72) || row.time_window;
    const feeNote = payload?.feeNote !== undefined ? sanitizeText(payload.feeNote, 90) : row.fee_note;
    const description = sanitizeText(payload?.description, 380) || row.description;
    assertNoContactLeak([["tiêu đề sự kiện", title], ["tên sân", venueName], ["ghi chú", feeNote], ["mô tả", description]]);
    const now = new Date().toISOString();
    sql.exec(
      "UPDATE venue_events SET venue_id = ?, venue_name = ?, sport_id = ?, event_type = ?, title = ?, time_window = ?, fee_note = ?, description = ?, updated_at = ? WHERE id = ?",
      venueId, venueName, sportId, eventType, title, timeWindow, feeNote, description, now, eventId
    );
    const updated = sql.exec("SELECT * FROM venue_events WHERE id = ?", eventId).one();
    const list = await this.listVenueEvents(city, {}, authUser.id, authUser.role === "admin");
    return { event: this.formatVenueEventRow(updated, authUser.id, authUser.role === "admin"), events: list.events };
  }

  async deleteVenueEvent(city, eventId, authUser) {
    await this.ensureSeeded(city);
    if (!authUser || (authUser.role !== "partner" && authUser.role !== "admin")) {
      throw new Error("FORBIDDEN: Chỉ Đối tác sân hoặc Admin mới có quyền gỡ sự kiện sân.");
    }
    const sql = this.ctx.storage.sql;
    const row = sql.exec("SELECT * FROM venue_events WHERE id = ? AND city = ?", eventId, city).toArray()[0];
    if (!row) throw new Error("Không tìm thấy sự kiện sân này.");
    if (authUser.role !== "admin" && row.organizer_id !== authUser.id) {
      throw new Error("FORBIDDEN: Bạn chỉ có thể gỡ sự kiện sân do chính tài khoản của bạn đăng.");
    }
    sql.exec("UPDATE venue_events SET status = 'archived', updated_at = ? WHERE id = ?", new Date().toISOString(), eventId);
    const list = await this.listVenueEvents(city, {}, authUser.id, authUser.role === "admin");
    return { deleted: true, eventId, events: list.events };
  }
}
