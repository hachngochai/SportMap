export { SportMapArenaDB } from "./arena-do.mjs";
import {
  GITHUB_PAGES_ORIGIN,
  SECURITY_HEADERS,
  SESSION_COOKIE,
  SESSION_TTL_MS,
  STATIC_ASSETS,
  VALID_CITIES,
  buildIcsCalendar,
  parseCookies,
  sanitizeText,
} from "./shared.mjs";

function jsonResponse(data, status = 200, extraHeaders = {}) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      ...SECURITY_HEADERS,
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "private, no-store",
      ...extraHeaders,
    },
  });
}

function buildSessionCookie(token, clear = false) {
  if (clear) return `${SESSION_COOKIE}=; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=0`;
  return `${SESSION_COOKIE}=${encodeURIComponent(token)}; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=${Math.floor(SESSION_TTL_MS / 1000)}`;
}

function resolveCity(raw) {
  const c = typeof raw === "string" ? raw.toLowerCase().trim() : "";
  return VALID_CITIES.has(c) ? c : "hcm";
}

async function readJsonBody(request) {
  const len = Number(request.headers.get("content-length") || "0");
  if (len > 48_000) throw new Error("Payload quá lớn.");
  try {
    return await request.json();
  } catch {
    throw new Error("Dữ liệu JSON không hợp lệ.");
  }
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const pathname = url.pathname;
    const ipKey = request.headers.get("CF-Connecting-IP") || "local";

    if (pathname.startsWith("/api/v7/")) {
      try {
        const authStub = env.SPORTMAP_DB.getByName("global:auth");
        const cookies = parseCookies(request.headers.get("Cookie"));
        const rawSessionToken = cookies[SESSION_COOKIE] || "";
        const authUser = rawSessionToken ? await authStub.authResolveSession(rawSessionToken) : null;
        const headerClientId = sanitizeText(request.headers.get("X-Client-Id") || url.searchParams.get("clientId"), 64);
        const resolveActor = (bodyClientId = "") =>
          authUser ? authUser.id : sanitizeText(bodyClientId, 64) || headerClientId || "";

        if (request.method === "GET" && pathname === "/api/v7/health") {
          return jsonResponse({
            ok: true,
            service: "sportmap-v7",
            version: "7.2-full-backend",
            storage: "cloudflare-durable-objects-sqlite",
            cities: [...VALID_CITIES],
            modules: ["auth", "games", "venues", "suggestions", "players", "radar", "dm", "groups", "expenses", "ics", "notifications", "feedback", "reports"],
            appOrigin: env.APP_ORIGIN || url.origin,
          });
        }

        if (request.method === "GET" && pathname === "/api/v7/auth/me") {
          return jsonResponse({ user: authUser, authenticated: Boolean(authUser) });
        }
        if (request.method === "POST" && pathname === "/api/v7/auth/register") {
          const adminEmails = String(env.SPORTMAP_ADMIN_EMAILS || "").split(",").map((s) => s.trim()).filter(Boolean);
          const res = await authStub.authRegister(await readJsonBody(request), ipKey, adminEmails);
          return jsonResponse({ user: res.user, authenticated: true }, 201, { "Set-Cookie": buildSessionCookie(res.sessionToken) });
        }
        if (request.method === "POST" && pathname === "/api/v7/auth/login") {
          const seedEmail = String(env.SPORTMAP_ADMIN_EMAILS || "").split(",").map((s) => s.trim()).filter(Boolean)[0] || "";
          if (seedEmail && env.SPORTMAP_SEED_ADMIN_PASSWORD) {
            await authStub.ensureBootstrapAdmin(seedEmail, env.SPORTMAP_SEED_ADMIN_PASSWORD, "Admin Thành Đạt");
          }
          const res = await authStub.authLogin(await readJsonBody(request), ipKey);
          return jsonResponse({ user: res.user, authenticated: true }, 200, { "Set-Cookie": buildSessionCookie(res.sessionToken) });
        }
        if (request.method === "POST" && pathname === "/api/v7/auth/logout") {
          await authStub.authLogout(rawSessionToken);
          return jsonResponse({ ok: true, authenticated: false }, 200, { "Set-Cookie": buildSessionCookie("", true) });
        }

        // ---- Role-Based Access: Admin claim, Partner badge requests, Admin console ----
        const requireUser = () => {
          if (!authUser) throw new Error("UNAUTHORIZED: Vui lòng đăng nhập tài khoản để dùng tính năng này.");
          return authUser;
        };
        const requireAdmin = () => {
          const u = requireUser();
          if (u.role !== "admin") throw new Error("FORBIDDEN: Chỉ Quản trị viên (Admin) mới có quyền truy cập.");
          return u;
        };
        if (request.method === "POST" && pathname === "/api/v7/auth/claim-admin") {
          const body = await readJsonBody(request);
          return jsonResponse(await authStub.claimAdmin(requireUser(), body.setupKey, env.SPORTMAP_ADMIN_SETUP_KEY || "", ipKey));
        }
        if (pathname === "/api/v7/partner/request") {
          if (request.method === "GET") return jsonResponse({ request: authUser ? await authStub.getMyPartnerRequest(authUser.id) : null, user: authUser });
          if (request.method === "POST") return jsonResponse(await authStub.submitPartnerRequest(requireUser(), await readJsonBody(request)), 201);
        }
        if (request.method === "GET" && pathname === "/api/v7/admin/overview") {
          return jsonResponse(await authStub.getAdminOverview(requireAdmin()));
        }
        const adminRoleMatch = pathname.match(/^\/api\/v7\/admin\/users\/([^/]+)\/role$/);
        if (request.method === "POST" && adminRoleMatch) {
          return jsonResponse(await authStub.adminSetUserRole(requireAdmin(), decodeURIComponent(adminRoleMatch[1]), await readJsonBody(request)));
        }
        const adminReqMatch = pathname.match(/^\/api\/v7\/admin\/partner-requests\/([^/]+)\/review$/);
        if (request.method === "POST" && adminReqMatch) {
          return jsonResponse(await authStub.adminReviewPartnerRequest(requireAdmin(), decodeURIComponent(adminReqMatch[1]), await readJsonBody(request)));
        }

        // ---- Venue Events (public read · Partner/Admin write) ----
        if (pathname === "/api/v7/venue-events") {
          if (request.method === "GET") {
            const city = resolveCity(url.searchParams.get("city"));
            return jsonResponse(await env.SPORTMAP_DB.getByName(`city:${city}`).listVenueEvents(city, { sport: url.searchParams.get("sport"), venueId: url.searchParams.get("venueId") }, authUser?.id || "", authUser?.role === "admin"));
          }
          if (request.method === "POST") {
            const u = requireUser();
            const body = await readJsonBody(request);
            const city = resolveCity(body.city || url.searchParams.get("city"));
            return jsonResponse(await env.SPORTMAP_DB.getByName(`city:${city}`).createVenueEvent(city, u, body), 201);
          }
        }
        const veMatch = pathname.match(/^\/api\/v7\/venue-events\/([^/]+)$/);
        if (veMatch && (request.method === "PUT" || request.method === "DELETE")) {
          const u = requireUser();
          const body = request.method === "PUT" ? await readJsonBody(request) : {};
          const city = resolveCity(body.city || url.searchParams.get("city"));
          const stub = env.SPORTMAP_DB.getByName(`city:${city}`);
          const evId = decodeURIComponent(veMatch[1]);
          return jsonResponse(request.method === "PUT" ? await stub.editVenueEvent(city, evId, u, body) : await stub.deleteVenueEvent(city, evId, u));
        }

        if (request.method === "GET" && pathname === "/api/v7/bootstrap") {
          const city = resolveCity(url.searchParams.get("city"));
          const actorId = resolveActor();
          const stub = env.SPORTMAP_DB.getByName(`city:${city}`);
          const [data, notifData, dmData] = await Promise.all([
            stub.getBootstrap(city, actorId),
            actorId ? authStub.listNotifications(actorId) : Promise.resolve({ unreadCount: 0 }),
            actorId ? authStub.listDmThreads(actorId) : Promise.resolve({ threads: [], pendingIncoming: 0 }),
          ]);
          return jsonResponse({
            ...data,
            authUser,
            unreadNotifications: notifData.unreadCount,
            pendingDmCount: Number(dmData.pendingIncoming || 0),
            dmThreadCount: (dmData.threads || []).length,
          });
        }

        if (request.method === "GET" && pathname === "/api/v7/venues") {
          const city = resolveCity(url.searchParams.get("city"));
          const stub = env.SPORTMAP_DB.getByName(`city:${city}`);
          return jsonResponse(await stub.listVenues(city, {
            sport: url.searchParams.get("sport"), q: url.searchParams.get("q"),
            lat: url.searchParams.get("lat"), lng: url.searchParams.get("lng"), radiusKm: url.searchParams.get("radiusKm"),
          }));
        }

        if (request.method === "POST" && pathname === "/api/v7/venues/propose") {
          const body = await readJsonBody(request);
          const city = resolveCity(body.city || url.searchParams.get("city"));
          return jsonResponse(await env.SPORTMAP_DB.getByName(`city:${city}`).proposeVenue(city, resolveActor(body.clientId), body), 201);
        }

        if (pathname === "/api/v7/suggestions" && (request.method === "GET" || request.method === "POST")) {
          const body = request.method === "POST" ? await readJsonBody(request) : {};
          const city = resolveCity(body.city || url.searchParams.get("city"));
          return jsonResponse(await env.SPORTMAP_DB.getByName(`city:${city}`).getSuggestions(city, body.q ?? url.searchParams.get("q") ?? ""));
        }

        if (request.method === "POST" && pathname === "/api/v7/games") {
          const body = await readJsonBody(request);
          const city = resolveCity(body.city || url.searchParams.get("city"));
          const actorId = resolveActor(body.clientId);
          const res = await env.SPORTMAP_DB.getByName(`city:${city}`).createGame(city, actorId, { ...body, hostName: authUser?.displayName || body.hostName });
          if (actorId) await authStub.pushNotification(actorId, "game_created", "Đã đăng kèo mới thành công", `${res.game.title} tại ${res.game.venue}.`, { gameId: res.game.id, sportId: res.game.sportId, city });
          return jsonResponse(res, 201);
        }

        const icsMatch = pathname.match(/^\/api\/v7\/games\/([^/]+)\/ics$/);
        if (request.method === "GET" && icsMatch) {
          const city = resolveCity(url.searchParams.get("city"));
          const gameId = decodeURIComponent(icsMatch[1]);
          const game = await env.SPORTMAP_DB.getByName(`city:${city}`).getGameForIcs(city, gameId);
          if (!game) return jsonResponse({ error: "Không tìm thấy kèo để xuất lịch." }, 404);
          return new Response(buildIcsCalendar(game, city), {
            status: 200,
            headers: {
              ...SECURITY_HEADERS,
              "Content-Type": "text/calendar; charset=utf-8",
              "Content-Disposition": `attachment; filename="sportmap-${gameId.replace(/[^a-zA-Z0-9_-]/g, "")}.ics"`,
              "Cache-Control": "private, no-store",
            },
          });
        }

        const joinMatch = pathname.match(/^\/api\/v7\/games\/([^/]+)\/join$/);
        if (request.method === "POST" && joinMatch) {
          const body = await readJsonBody(request);
          const city = resolveCity(body.city || url.searchParams.get("city"));
          const actorId = resolveActor(body.clientId);
          const res = await env.SPORTMAP_DB.getByName(`city:${city}`).joinGame(city, decodeURIComponent(joinMatch[1]), actorId, { ...body, playerName: authUser?.displayName || body.playerName });
          if (actorId && !res.idempotent) {
            await authStub.pushNotification(actorId, res.participation?.waitlist ? "waitlist_joined" : "seat_confirmed", res.participation?.waitlist ? "Đã vào danh sách chờ" : "Đã chốt suất tham gia kèo", `${res.game.title} (${res.participation?.slotLabel}).`, { gameId: res.game.id, sportId: res.game.sportId, city });
          }
          return jsonResponse(res);
        }

        const withdrawMatch = pathname.match(/^\/api\/v7\/games\/([^/]+)\/withdraw$/);
        if (request.method === "POST" && withdrawMatch) {
          const body = await readJsonBody(request);
          const city = resolveCity(body.city || url.searchParams.get("city"));
          const res = await env.SPORTMAP_DB.getByName(`city:${city}`).withdrawGame(city, decodeURIComponent(withdrawMatch[1]), resolveActor(body.clientId), body);
          if (res.promotedActorId) {
            await authStub.pushNotification(res.promotedActorId, "waitlist_promoted", "Bạn vừa được đôn suất từ hàng chờ!", `Kèo "${res.game?.title || ""}" có chỗ trống và đã giữ suất cho bạn.`, { gameId: res.game?.id, city });
          }
          return jsonResponse(res);
        }

        const editMatch = pathname.match(/^\/api\/v7\/games\/([^/]+)\/edit$/);
        if (request.method === "POST" && editMatch) {
          const body = await readJsonBody(request);
          const city = resolveCity(body.city || url.searchParams.get("city"));
          const res = await env.SPORTMAP_DB.getByName(`city:${city}`).editGame(city, decodeURIComponent(editMatch[1]), resolveActor(body.clientId), body);
          if (res.scheduleChanged) {
            for (const target of res.affectedActors || []) {
              await authStub.pushNotification(target, "game_rescheduled", "Kèo đã đổi giờ hoặc sân — cần xác nhận lại", `${res.game.title} → ${res.game.time} · ${res.game.venue}.`, { gameId: res.game.id, sportId: res.game.sportId, city });
            }
          }
          return jsonResponse(res);
        }

        const cancelMatch = pathname.match(/^\/api\/v7\/games\/([^/]+)\/cancel$/);
        if (request.method === "POST" && cancelMatch) {
          const body = await readJsonBody(request);
          const city = resolveCity(body.city || url.searchParams.get("city"));
          const res = await env.SPORTMAP_DB.getByName(`city:${city}`).cancelGame(city, decodeURIComponent(cancelMatch[1]), resolveActor(body.clientId), body);
          for (const target of res.affectedActors || []) {
            await authStub.pushNotification(target, "game_cancelled", "Chủ kèo đã hủy buổi chơi", `${res.game.title} · Lý do: ${res.reasonLabel}.`, { gameId: res.game.id, city });
          }
          return jsonResponse(res);
        }

        const reconfirmMatch = pathname.match(/^\/api\/v7\/games\/([^/]+)\/reconfirm$/);
        if (request.method === "POST" && reconfirmMatch) {
          const body = await readJsonBody(request);
          const city = resolveCity(body.city || url.searchParams.get("city"));
          return jsonResponse(await env.SPORTMAP_DB.getByName(`city:${city}`).reconfirmSeat(city, decodeURIComponent(reconfirmMatch[1]), resolveActor(body.clientId)));
        }

        const attendMatch = pathname.match(/^\/api\/v7\/games\/([^/]+)\/attendance$/);
        if (request.method === "POST" && attendMatch) {
          const body = await readJsonBody(request);
          const city = resolveCity(body.city || url.searchParams.get("city"));
          return jsonResponse(await env.SPORTMAP_DB.getByName(`city:${city}`).recordAttendance(city, decodeURIComponent(attendMatch[1]), resolveActor(body.clientId), body));
        }

        const expToggleMatch = pathname.match(/^\/api\/v7\/games\/([^/]+)\/expenses\/([^/]+)\/toggle$/);
        if (request.method === "POST" && expToggleMatch) {
          const body = await readJsonBody(request);
          const city = resolveCity(body.city || url.searchParams.get("city"));
          return jsonResponse(await env.SPORTMAP_DB.getByName(`city:${city}`).toggleExpenseSettled(city, decodeURIComponent(expToggleMatch[1]), decodeURIComponent(expToggleMatch[2])));
        }

        const expMatch = pathname.match(/^\/api\/v7\/games\/([^/]+)\/expenses$/);
        if (expMatch) {
          const gameId = decodeURIComponent(expMatch[1]);
          if (request.method === "GET") {
            const city = resolveCity(url.searchParams.get("city"));
            return jsonResponse(await env.SPORTMAP_DB.getByName(`city:${city}`).listExpenses(city, gameId));
          }
          if (request.method === "POST") {
            const body = await readJsonBody(request);
            const city = resolveCity(body.city || url.searchParams.get("city"));
            return jsonResponse(await env.SPORTMAP_DB.getByName(`city:${city}`).addExpense(city, gameId, resolveActor(body.clientId), body), 201);
          }
        }

        const msgMatch = pathname.match(/^\/api\/v7\/games\/([^/]+)\/messages$/);
        if (msgMatch) {
          const gameId = decodeURIComponent(msgMatch[1]);
          if (request.method === "GET") {
            const city = resolveCity(url.searchParams.get("city"));
            return jsonResponse(await env.SPORTMAP_DB.getByName(`city:${city}`).listMessages(city, gameId));
          }
          if (request.method === "POST") {
            const body = await readJsonBody(request);
            const city = resolveCity(body.city || url.searchParams.get("city"));
            return jsonResponse(await env.SPORTMAP_DB.getByName(`city:${city}`).postMessage(city, gameId, resolveActor(body.clientId), { ...body, senderName: authUser?.displayName || body.senderName }), 201);
          }
        }

        if (request.method === "POST" && pathname === "/api/v7/intents") {
          const body = await readJsonBody(request);
          const city = resolveCity(body.city || url.searchParams.get("city"));
          return jsonResponse(await env.SPORTMAP_DB.getByName(`city:${city}`).createIntent(city, resolveActor(body.clientId), { ...body, creatorName: authUser?.displayName || body.creatorName }), 201);
        }

        const interestMatch = pathname.match(/^\/api\/v7\/intents\/([^/]+)\/interest$/);
        if (request.method === "POST" && interestMatch) {
          const body = await readJsonBody(request);
          const city = resolveCity(body.city || url.searchParams.get("city"));
          return jsonResponse(await env.SPORTMAP_DB.getByName(`city:${city}`).toggleIntentInterest(city, decodeURIComponent(interestMatch[1]), resolveActor(body.clientId), body));
        }

        const convertMatch = pathname.match(/^\/api\/v7\/intents\/([^/]+)\/convert$/);
        if (request.method === "POST" && convertMatch) {
          const body = await readJsonBody(request);
          const city = resolveCity(body.city || url.searchParams.get("city"));
          const res = await env.SPORTMAP_DB.getByName(`city:${city}`).convertIntentToGame(city, decodeURIComponent(convertMatch[1]), resolveActor(body.clientId), { ...body, hostName: authUser?.displayName || body.hostName });
          for (const target of res.interestedActors || []) {
            await authStub.pushNotification(target, "intent_converted", "Lời rủ bạn quan tâm đã chốt thành kèo!", `${res.game.title} tại ${res.game.venue} (${res.game.time}). Hãy vào xin suất ngay!`, { gameId: res.game.id, sportId: res.game.sportId, city });
          }
          return jsonResponse(res, 201);
        }

        if (request.method === "POST" && pathname === "/api/v7/profile") {
          const body = await readJsonBody(request);
          const city = resolveCity(body.city || url.searchParams.get("city"));
          const actorId = resolveActor(body.clientId);
          const res = await env.SPORTMAP_DB.getByName(`city:${city}`).saveProfile(city, actorId, body);
          if (actorId) {
            try {
              await authStub.upsertDmPresence(actorId, {
                displayName: authUser?.displayName || body.displayName,
                city,
                sportId: Array.isArray(body.sports) ? body.sports[0] : "badminton",
                discoverable: body.visibility === "profile",
              });
            } catch {}
          }
          return jsonResponse(res);
        }

        if (request.method === "GET" && pathname === "/api/v7/players") {
          const city = resolveCity(url.searchParams.get("city"));
          return jsonResponse(await env.SPORTMAP_DB.getByName(`city:${city}`).listPlayers(city, resolveActor(), { sport: url.searchParams.get("sport"), playCell: url.searchParams.get("playCell") }));
        }

        if (request.method === "GET" && pathname === "/api/v7/radar/scan") {
          const city = resolveCity(url.searchParams.get("city"));
          return jsonResponse(await env.SPORTMAP_DB.getByName(`city:${city}`).scanRadar(city, resolveActor(), url.searchParams.get("sport"), url.searchParams.get("playCell")));
        }

        if (request.method === "POST" && pathname === "/api/v7/radar/toggle") {
          const body = await readJsonBody(request);
          const city = resolveCity(body.city || url.searchParams.get("city"));
          return jsonResponse(await env.SPORTMAP_DB.getByName(`city:${city}`).toggleRadar(city, resolveActor(body.clientId), body));
        }

        if (pathname === "/api/v7/groups") {
          if (request.method === "GET") {
            const city = resolveCity(url.searchParams.get("city"));
            return jsonResponse(await env.SPORTMAP_DB.getByName(`city:${city}`).listGroups(city, resolveActor()));
          }
          if (request.method === "POST") {
            const body = await readJsonBody(request);
            const city = resolveCity(body.city || url.searchParams.get("city"));
            return jsonResponse(await env.SPORTMAP_DB.getByName(`city:${city}`).createGroup(city, resolveActor(body.clientId), { ...body, ownerName: authUser?.displayName || body.ownerName }), 201);
          }
        }

        const grpJoinMatch = pathname.match(/^\/api\/v7\/groups\/([^/]+)\/join$/);
        if (request.method === "POST" && grpJoinMatch) {
          const body = await readJsonBody(request);
          const city = resolveCity(body.city || url.searchParams.get("city"));
          return jsonResponse(await env.SPORTMAP_DB.getByName(`city:${city}`).toggleGroupJoin(city, decodeURIComponent(grpJoinMatch[1]), resolveActor(body.clientId), { ...body, memberName: authUser?.displayName || body.memberName }));
        }

        const grpRsvpMatch = pathname.match(/^\/api\/v7\/groups\/([^/]+)\/rsvp$/);
        if (request.method === "POST" && grpRsvpMatch) {
          const body = await readJsonBody(request);
          const city = resolveCity(body.city || url.searchParams.get("city"));
          return jsonResponse(await env.SPORTMAP_DB.getByName(`city:${city}`).toggleGroupRsvp(city, decodeURIComponent(grpRsvpMatch[1]), resolveActor(body.clientId), { ...body, memberName: authUser?.displayName || body.memberName }));
        }

        if (request.method === "GET" && pathname === "/api/v7/my-activity") {
          const city = resolveCity(url.searchParams.get("city"));
          return jsonResponse(await env.SPORTMAP_DB.getByName(`city:${city}`).getMyActivity(city, resolveActor()));
        }

        if (request.method === "GET" && pathname === "/api/v7/notifications") {
          return jsonResponse(await authStub.listNotifications(resolveActor()));
        }
        if (request.method === "POST" && pathname === "/api/v7/notifications/read") {
          const body = await readJsonBody(request);
          return jsonResponse(await authStub.markNotificationsRead(resolveActor(body.clientId), body.notificationId || null));
        }

        if (request.method === "POST" && pathname === "/api/v7/dm/presence") {
          const body = await readJsonBody(request);
          const actorId = resolveActor(body.clientId);
          return jsonResponse(await authStub.upsertDmPresence(actorId, { ...body, displayName: authUser?.displayName || body.displayName }));
        }
        if (request.method === "GET" && pathname === "/api/v7/dm/peers") {
          return jsonResponse(await authStub.listRealDmPeers(resolveActor(), url.searchParams.get("q") || ""));
        }
        if (request.method === "GET" && pathname === "/api/v7/dm/threads") {
          return jsonResponse(await authStub.listDmThreads(resolveActor()));
        }
        if (request.method === "POST" && pathname === "/api/v7/dm/request") {
          const body = await readJsonBody(request);
          return jsonResponse(await authStub.requestDm(resolveActor(body.clientId), authUser?.displayName || sanitizeText(body.senderName, 36) || "Thành viên SportMap", body), 201);
        }
        const dmRespondMatch = pathname.match(/^\/api\/v7\/dm\/([^/]+)\/respond$/);
        if (request.method === "POST" && dmRespondMatch) {
          const body = await readJsonBody(request);
          return jsonResponse(await authStub.respondDm(resolveActor(body.clientId), decodeURIComponent(dmRespondMatch[1]), body.action));
        }
        const dmMsgMatch = pathname.match(/^\/api\/v7\/dm\/([^/]+)\/messages$/);
        if (request.method === "POST" && dmMsgMatch) {
          const body = await readJsonBody(request);
          return jsonResponse(await authStub.postDmMessage(resolveActor(body.clientId), authUser?.displayName || sanitizeText(body.senderName, 36) || "Thành viên SportMap", decodeURIComponent(dmMsgMatch[1]), body), 201);
        }

        if (pathname === "/api/v7/feedback") {
          if (request.method === "GET") return jsonResponse(await authStub.listMyFeedback(resolveActor()));
          if (request.method === "POST") {
            const body = await readJsonBody(request);
            return jsonResponse(await authStub.submitFeedback(resolveActor(body.clientId), body, ipKey), 201);
          }
        }

        if (request.method === "POST" && pathname === "/api/v7/reports") {
          const body = await readJsonBody(request);
          const city = resolveCity(body.city || url.searchParams.get("city"));
          return jsonResponse(await env.SPORTMAP_DB.getByName(`city:${city}`).submitReport(city, resolveActor(body.clientId), body), 201);
        }

        return jsonResponse({ error: "API route không tồn tại." }, 404);
      } catch (err) {
        const raw = err instanceof Error ? err.message : "Lỗi xử lý máy chủ.";
        const status = raw.startsWith("UNAUTHORIZED:") ? 401 : raw.startsWith("FORBIDDEN:") ? 403 : 400;
        const message = raw.replace(/^(UNAUTHORIZED|FORBIDDEN):\s*/, "");
        console.error(JSON.stringify({ event: "sportmap_v7_api_error", pathname, status }));
        return jsonResponse({ error: message, code: status === 401 ? "unauthorized" : status === 403 ? "forbidden" : "bad_request" }, status);
      }
    }

    if (request.method !== "GET" && request.method !== "HEAD") {
      return new Response("Method Not Allowed", { status: 405, headers: SECURITY_HEADERS });
    }
    const asset = STATIC_ASSETS[pathname];
    if (!asset) return new Response("Not Found", { status: 404, headers: SECURITY_HEADERS });
    const upstream = await fetch(`${GITHUB_PAGES_ORIGIN}/${asset.file}`, {
      cf: { cacheEverything: true, cacheTtl: asset.immutable ? 86400 : 3600 },
      headers: { "User-Agent": "SportMap-V7-Edge-Worker" },
    });
    if (!upstream.ok) return new Response("Không thể tải giao diện tĩnh từ nguồn.", { status: 502, headers: SECURITY_HEADERS });
    const headers = new Headers(SECURITY_HEADERS);
    headers.set("Content-Type", asset.type);
    headers.set("Cache-Control", asset.immutable ? "public, max-age=86400, stale-while-revalidate=604800" : "no-cache, must-revalidate");
    return new Response(request.method === "HEAD" ? null : upstream.body, { status: 200, headers });
  },
};
