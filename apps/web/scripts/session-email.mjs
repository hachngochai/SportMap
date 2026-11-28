const notices = {
  PlayerJoined: ["Bạn đã có chỗ", "Yêu cầu tham gia đã được duyệt."],
  WaitlistOffered: ["Có chỗ đang giữ cho bạn", "Mở Hoạt động để xác nhận trước khi hết hạn."],
  GameRescheduled: ["Buổi chơi đã thay đổi", "Mở Hoạt động để xem thông tin mới và trạng thái xác nhận."],
  GameCancelled: ["Buổi chơi đã hủy", "Mở buổi chơi để xem thông tin cập nhật."],
  Reminder: ["Sắp đến giờ chơi", "Mở buổi chơi để kiểm tra thời gian và địa điểm."],
};

function endpoint(value, { origin = false } = {}) {
  const url = new URL(value);
  const local = url.protocol === "http:" && ["127.0.0.1", "localhost", "[::1]"].includes(url.hostname);
  if ((!local && url.protocol !== "https:") || url.username || url.password || url.hash || (origin && url.href !== url.origin + "/")) {
    throw new Error("Invalid session email endpoint");
  }
  return url;
}

export function loadSessionEmailConfig(env) {
  if (env.SPORTMAP_SESSION_EMAIL_ENABLED !== "true") return null;
  const relay = endpoint(env.SPORTMAP_SESSION_EMAIL_RELAY);
  const origin = endpoint(env.APP_ORIGIN, { origin: true });
  const bearer = env.SPORTMAP_SESSION_EMAIL_TOKEN;
  const from = env.SPORTMAP_SESSION_EMAIL_FROM;
  if (!bearer || !from || !/^[^@\s]+@[^@\s]+$/.test(from)) throw new Error("Missing session email sender configuration");
  return { relay, origin, bearer, from };
}

function content(message, origin) {
  const notice = notices[message.kind];
  if (!notice || !/^\/(?:my-games|games\/[a-zA-Z0-9-]{1,80})$/.test(message.target_path)) return null;
  const showTime = new Intl.DateTimeFormat("vi-VN", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Ho_Chi_Minh" });
  const lines = [notice[1]];
  if (message.expires_at) lines.push("Hạn xác nhận " + showTime.format(new Date(message.expires_at)));
  lines.push(new URL(message.target_path, origin).href);
  return { subject: notice[0], text: lines.join("\n\n") };
}

// The relay must persist Idempotency-Key before acknowledging acceptance. A lost
// response can then be retried without a second message to the recipient.
async function sendEmail(config, id, message, request) {
  const copy = content(message, config.origin);
  if (!copy) return "failed";
  try {
    const response = await request(config.relay, {
      method: "POST",
      headers: {
        authorization: "Bearer " + config.bearer,
        "idempotency-key": id,
        "content-type": "application/json",
      },
      body: JSON.stringify({ from: config.from, to: message.email, ...copy }),
      redirect: "error",
      signal: AbortSignal.timeout(8_000),
    });
    if (response.body) await response.body.cancel();
    if (response.ok) return "sent";
    if (response.status === 408 || response.status === 429 || response.status >= 500) return "retry";
    return "failed";
  } catch {
    return "retry";
  }
}

export async function runSessionEmailBatch(database, config, request = fetch) {
  const jobs = await database`select * from public.sportmap_lease_session_email(10)`;
  const counts = { sent: 0, retry: 0, failed: 0, discarded: 0, leaseExpired: 0 };
  for (const { id, lease } of jobs) {
    const [message] = await database`select * from public.sportmap_session_email_message(${id},${lease})`;
    const outcome = message ? await sendEmail(config, id, message, request) : "discarded";
    const [updated] = await database`select public.sportmap_finish_session_email(${id},${lease},${outcome}) as saved`;
    counts[updated.saved ? outcome : "leaseExpired"]++;
  }
  return counts;
}
