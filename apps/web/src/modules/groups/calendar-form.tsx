"use client";

import { useActionState, type ReactNode } from "react";
import { useFormStatus } from "react-dom";
import { unstable_rethrow } from "next/navigation";
import { groupCalendarVi as copy } from "@/i18n/group-calendar-vi";
import { updateGroupCalendar } from "./calendar-actions";
import type { CalendarStatus } from "./calendar";

export function GroupCalendarForm({ group, requestId, version, operation, children }: {
  group: string; requestId: string; version: number; operation: "series" | "occurrence"; children: ReactNode;
}) {
  const [status, action] = useActionState(async (prior: CalendarStatus | null, form: FormData) => {
    try {
      return await updateGroupCalendar(prior, form);
    } catch (error) {
      unstable_rethrow(error);
      return "error" as const;
    }
  }, null);
  const success = status && ["saved", "rescheduled", "unchanged"].includes(status);
  return <form action={action} onReset={event => event.preventDefault()} className="mt-2 grid gap-3">
    <input type="hidden" name="request_id" value={requestId} />
    <input type="hidden" name="target_group" value={group} />
    <input type="hidden" name="expected_version" value={version} />
    <input type="hidden" name="operation" value={operation} />
    {children}
    {status && <p role={success ? "status" : "alert"} className={success ? "text-sm text-emerald-800" : "text-sm text-rose-800"}>
      {copy[status]}
    </p>}
  </form>;
}

export function GroupCalendarSubmit({ children, secondary = false }: { children: ReactNode; secondary?: boolean }) {
  const { pending } = useFormStatus();
  return <button className={(secondary ? "filter-button" : "primary-button") + " min-h-11 justify-self-start"} disabled={pending}>
    {pending ? copy.saving : children}
  </button>;
}
