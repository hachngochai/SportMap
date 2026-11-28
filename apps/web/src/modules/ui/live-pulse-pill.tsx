"use client";

import { ChevronDown, MapPin } from "lucide-react";
import { redesignVi } from "@/i18n/redesign-vi";
import { v6Vi } from "@/i18n/v6-vi";
import type { Connection } from "@/modules/live/transport";

export function LivePulsePill({ connection, expired, area, onArea }: {
  connection?: Connection; expired?: boolean; area?: string; onArea?: (trigger: HTMLButtonElement) => void;
}) {
  const label = expired ? v6Vi.session : connection && redesignVi.live[connection];
  return <div className="sm-live-pill" data-live-state={connection}>
    {label&&<><span className="sm-live-dot" aria-hidden="true" /><span role="status">{label}</span></>}
    {onArea && <button type="button" className="sm-live-area" onClick={event => onArea(event.currentTarget)}>
      <MapPin size={15} aria-hidden="true" /><span>{area}</span><ChevronDown size={14} aria-hidden="true" />
    </button>}
  </div>;
}
