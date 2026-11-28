"use client";

import { useEffect, useState } from "react";
import { sameTimeZone, timeZoneLabel } from "@/i18n/time-zone";

export function AvailabilityZone({ zone }: { zone: string }) {
  const [label,setLabel] = useState("");
  useEffect(() => {
    const local = Intl.DateTimeFormat().resolvedOptions().timeZone;
    setLabel(sameTimeZone(local,zone)?"":timeZoneLabel(zone));
  }, [zone]);
  return label ? <p className="text-xs text-slate-600">{label}</p> : null;
}
