type CalendarGame = {
  title: string; venue: string; city: string; starts_at: string;
  state: string; schedule_revision: number;
};

function escapeText(value: string) {
  return value.replace(/\\/g, "\\\\").replace(/\r\n|\r|\n/g, "\\n").replace(/;/g, "\\;").replace(/,/g, "\\,");
}

function utcTime(value: string) {
  return new Date(value).toISOString().replace(/[-:]/g, "").replace(/\.\d{3}Z$/, "Z");
}

function foldLine(value: string) {
  const lines: string[] = [];
  const encoder = new TextEncoder();
  let line = "";
  let bytes = 0;
  for (const char of value) {
    const size = encoder.encode(char).length;
    if (bytes + size > 75) {
      lines.push(line);
      line = " ";
      bytes = 1;
    }
    line += char;
    bytes += size;
  }
  lines.push(line);
  return lines.join("\r\n");
}

export function gameCalendar(id: string, game: CalendarGame, now = new Date()) {
  return [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//SportMap//Games//VI",
    "CALSCALE:GREGORIAN",
    "METHOD:PUBLISH",
    "BEGIN:VEVENT",
    "UID:" + id + "@sportmap",
    "DTSTAMP:" + utcTime(now.toISOString()),
    "DTSTART:" + utcTime(game.starts_at),
    "SEQUENCE:" + (game.schedule_revision + (game.state === "cancelled" ? 1 : 0)),
    "SUMMARY:" + escapeText(game.title),
    "LOCATION:" + escapeText(game.venue + " · " + game.city),
    "STATUS:" + (game.state === "cancelled" ? "CANCELLED" : "CONFIRMED"),
    "END:VEVENT",
    "END:VCALENDAR",
    "",
  ].map(foldLine).join("\r\n");
}
