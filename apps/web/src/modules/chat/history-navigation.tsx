import Link from "next/link";
import { chatVi as copy } from "@/i18n/chat-vi";

export function HistoryNavigation({ path, older, isHistory }: { path: string; older: string | null; isHistory: boolean }) {
  return (
    <nav aria-label={copy.history} className="mt-4 flex flex-wrap gap-2">
      {older && <Link prefetch={false} href={path + (path.includes("?") ? "&" : "?") + "before=" + older} className="filter-button">{copy.older}</Link>}
      {isHistory && <Link prefetch={false} href={path} className="filter-button">{copy.newest}</Link>}
    </nav>
  );
}
