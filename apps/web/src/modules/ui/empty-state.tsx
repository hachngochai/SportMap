import Link from "next/link";
import { Bell, CalendarDays, Compass, UsersRound } from "lucide-react";
import type { ReactNode } from "react";
import { uiVi } from "@/i18n/ui-vi";
const icons = { discover: Compass, inbox: Bell, activity: CalendarDays, players: UsersRound };

export function EmptyState({ message, action, icon, variant = "discover" }: {
  message: string; action?: ReactNode; icon?: ReactNode; variant?: keyof typeof icons;
}) {
  const Icon = icons[variant];
  return <div className="empty-state">
    <span className="empty-state-icon" aria-hidden="true">{icon ?? <Icon size={27} />}</span>
    <h3>{message}</h3>
    {action && <div className="empty-action">{action}</div>}
  </div>;
}
export function ExploreEmptyAction({ label = uiVi.explore }: { label?: string } = {}) { return <Link href="/" prefetch={false} className="primary-button">{label}</Link>; }
