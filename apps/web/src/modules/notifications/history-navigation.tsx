import Link from "next/link";
import { notificationVi as copy } from "@/i18n/notification-vi";
import { noticePagePath, type NoticeCursors } from "./pagination";

export function NoticeHistory({ stream, older, cursors }: {
  stream: keyof NoticeCursors; older: string | null; cursors: NoticeCursors;
}) {
  return (
    <nav aria-label={stream === "game" ? copy.gameHistory : copy.updateHistory} className="mt-4 flex flex-wrap gap-2">
      {older && <Link prefetch={false} href={noticePagePath({...cursors, [stream]: older})} className="filter-button">{copy.older}</Link>}
      {cursors[stream] && <Link prefetch={false} href={noticePagePath({...cursors, [stream]: null})} className="filter-button">{copy.latest}</Link>}
    </nav>
  );
}
