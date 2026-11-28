import { Clock } from "lucide-react";
import { timeDomainVi as copy } from "@/i18n/time-domain-vi";
import type { WeeklyAvailability } from "@/modules/games/time-domain";
import { redesignVi } from "@/i18n/redesign-vi";
import { AvailabilityZone } from "./availability-zone";

const clock = (minute: number) => `${Math.floor(minute / 60).toString().padStart(2, "0")}:${(minute % 60).toString().padStart(2, "0")}`;

function dayRanges(days: number[]) {
  const spans: number[][] = [];
  for (const day of [...new Set(days)].sort((a, b) => a - b)) {
    const last = spans.at(-1);
    if (last && day === last.at(-1)! + 1) last.push(day);
    else spans.push([day]);
  }
  const labels = redesignVi.profile.days;
  return spans.map(span => span.length === 1 ? labels[span[0] - 1] : `${labels[span[0] - 1]} – ${labels[span.at(-1)! - 1]}`).join(", ");
}

export function AvailabilitySummary({ schedule, legacy }: { schedule?: WeeklyAvailability | null; legacy: string }) {
  if (!schedule) {
    return (
      <p className="mt-2 inline-flex items-center gap-1.5 text-sm text-slate-600">
        <Clock size={14} aria-hidden="true" className="shrink-0 text-emerald-700" />
        <span>{legacy} · {copy.unknown}</span>
      </p>
    );
  }
  const groups = new Map<string, { start: number; end: number; overnight: boolean; days: number[] }>();
  for (const interval of schedule.intervals) {
    const key = [interval.start, interval.end, interval.overnight].join(":");
    const group = groups.get(key);
    if (group) group.days.push(interval.day);
    else groups.set(key, { ...interval, days: [interval.day] });
  }
  return (
    <div className="mt-2 text-sm">
      <AvailabilityZone zone={schedule.timeZone} />
      {schedule.flexible && <p className="mt-1 text-slate-700">{copy.flexible}</p>}
      {!!groups.size && (
        <ul className="mt-2 flex flex-wrap gap-2">
          {[...groups].map(([key, group]) => (
            <li key={key} className="sm-schedule-chip">
              <Clock size={14} aria-hidden="true" className="shrink-0 text-emerald-700" />
              <span>
                <strong>{dayRanges(group.days)}</strong> · {clock(group.start)} – {clock(group.end)}
                {group.overnight ? ` · ${copy.overnight}` : ""}
              </span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
