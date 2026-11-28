"use client";

import { useActionState } from "react";
import { avatarSharingVi as copy } from "@/i18n/avatar-vi";
import { setAvatarSharing } from "./avatar-sharing-action";

export type AvatarSharing = { request_id: string; shared: boolean; can_enable: boolean };

export function AvatarSharingControl({ sharing }: { sharing: AvatarSharing }) {
  const [status, action, pending] = useActionState(setAvatarSharing, null);
  return (
    <form action={action} className="grid gap-2 rounded-lg border border-slate-200 p-3 text-sm">
      <input type="hidden" name="request" value={sharing.request_id} />
      <p className="font-semibold">{sharing.shared ? copy.shared : copy.private}</p>
      <p className="text-slate-600">{sharing.can_enable ? copy.help : copy.ineligible}</p>
      {(sharing.shared || sharing.can_enable) && <button className="filter-button justify-self-start"
        name="enable" value={sharing.shared ? "false" : "true"} disabled={pending}>
        {sharing.shared ? copy.stop : copy.start}
      </button>}
      {status && <p role={status === "saved" ? "status" : "alert"}>{copy[status]}</p>}
    </form>
  );
}
