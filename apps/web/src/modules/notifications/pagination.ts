export type NoticePage<T> = { items: T[]; older: string | null };
export type NoticeCursors = { game: string | null; update: string | null };

export function noticeCursor(value: string | string[] | undefined): string | null {
  return typeof value === "string" && /^[1-9]\d{0,18}$/.test(value)
    && BigInt(value) <= BigInt("9223372036854775807") ? value : null;
}

export function noticePagePath(cursors: NoticeCursors): string {
  const query = new URLSearchParams();
  if (cursors.game) query.set("game_before", cursors.game);
  if (cursors.update) query.set("update_before", cursors.update);
  return "/notifications" + (query.size ? "?" + query.toString() : "");
}
