"use client";
import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { RotateCw } from "lucide-react";
import { uiVi } from "@/i18n/ui-vi";
export function RefreshButton({ onRefresh, busy = false, compact = false, updateAvailable = false }: {
  onRefresh?: () => void;
  busy?: boolean;
  compact?: boolean;
  updateAvailable?: boolean;
}) {
  const router = useRouter(); const [pending, startTransition] = useTransition();
  const working = busy || pending;
  const title = working ? uiVi.refreshing : uiVi.refresh;
  return <button type="button" className="filter-button refresh-button min-w-11" aria-label={title} aria-busy={working} disabled={working}
    data-update-available={updateAvailable || undefined}
    onClick={() => startTransition(() => onRefresh ? onRefresh() : router.refresh())}>
    <RotateCw size={17} aria-hidden="true" />{!compact && <span>{title}</span>}
  </button>;
}
