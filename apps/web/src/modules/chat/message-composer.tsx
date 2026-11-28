"use client";

import { useActionState, useEffect, useRef, useState } from "react";
import { Loader2, SendHorizontal } from "lucide-react";
import { ChatRefresh } from "./chat-refresh";
import { chatVi as copy } from "@/i18n/chat-vi";
import { directChatVi } from "@/i18n/direct-chat-vi";
import type { SendMessage } from "./contracts";

export function MessageComposer({ id, initialRequestId, send }: {
  id: string; initialRequestId: string; send: SendMessage;
}) {
  const draft = useRef<HTMLTextAreaElement>(null);
  const submitted = useRef(false);
  const [requestId, setRequestId] = useState(initialRequestId);
  const [status, action, busy] = useActionState(send, null);
  useEffect(() => {
    if (status === "saved" && !busy) {
      if (draft.current) draft.current.value = "";
      submitted.current = false;
      setRequestId(crypto.randomUUID());
    }
  }, [status, busy]);

  return (
    <form action={action} onSubmit={() => { submitted.current = true; }} onReset={event => event.preventDefault()} className="sm-composer">
      <ChatRefresh />
      <input name="id" type="hidden" value={id} />
      <input name="requestId" type="hidden" value={requestId} />
      <label htmlFor="message" className="sr-only">{copy.message}</label>
      <div className="sm-composer-bar">
        <textarea
          ref={draft}
          id="message"
          name="message"
          required
          maxLength={500}
          rows={2}
          placeholder={directChatVi.composerPlaceholder}
          disabled={busy}
          onChange={() => {
            if (submitted.current) {
              submitted.current = false;
              setRequestId(crypto.randomUUID());
            }
          }}
          className="sm-composer-input"
        />
        <button className="primary-button sm-composer-send" disabled={busy}>
          {busy ? <Loader2 size={17} aria-hidden="true" className="animate-spin" /> : <SendHorizontal size={17} aria-hidden="true" />}
          <span>{busy ? copy.sending : copy.send}</span>
        </button>
      </div>
      {status && (
        <p role={status === "saved" ? "status" : "alert"} className={`mt-2 text-xs font-semibold ${status === "saved" ? "text-emerald-800" : "text-red-800"}`}>
          {status === "saved" ? copy.sent : copy[status]}
        </p>
      )}
    </form>
  );
}
