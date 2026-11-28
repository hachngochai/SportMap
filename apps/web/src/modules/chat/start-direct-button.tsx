"use client";

import { useActionState, useEffect, useState } from "react";
import { Loader2, MessageCircle } from "lucide-react";
import { directChatVi as copy } from "@/i18n/direct-chat-vi";
import { cueMascot } from "@/modules/ui/mascot-motion";
import { startDirectChat } from "./start-direct";

export function StartDirectButton({
  game,
  profile,
  sport,
  host = false,
  variant = "secondary",
  className = "",
}: {
  game?: string;
  profile?: string;
  sport?: string;
  host?: boolean;
  variant?: "primary" | "secondary";
  className?: string;
}) {
  const [result, action, busy] = useActionState(startDirectChat, null);
  const [request, setRequest] = useState("");
  useEffect(() => setRequest(crypto.randomUUID()), []);
  const btnClass = variant === "primary" ? "sm-btn-primary" : "filter-button";
  const formClass = className || (variant === "primary" ? "" : "mt-3");
  return (
    <form action={action} onSubmit={() => cueMascot("wave")} className={formClass}>
      <input type="hidden" name="game" value={game ?? ""} />
      <input type="hidden" name="profile" value={profile ?? ""} />
      <input type="hidden" name="sport" value={sport ?? ""} />
      <input type="hidden" name="requestId" value={request} />
      <button className={btnClass} disabled={busy || !request} aria-busy={busy}>
        {busy ? <Loader2 size={17} aria-hidden="true" className="animate-spin" /> : <MessageCircle size={17} aria-hidden="true" />}
        <span>{busy ? copy.opening : host ? copy.contactHost : copy.contactPlayer}</span>
      </button>
      {result && <p role="alert" className="mt-2 text-sm text-red-800">{copy[result]}</p>}
    </form>
  );
}
