"use client";

import { useActionState } from "react";
import { sessionTemplateVi as copy } from "@/i18n/session-template-vi";
import { changeSessionTemplate } from "./session-template-actions";

export function SessionTemplateForm({ id, operation }: { id: string; operation: "save" | "remove" }) {
  const [state, action, pending] = useActionState(changeSessionTemplate, null);
  return <form action={action} className="text-sm">
    <input type="hidden" name="id" value={id} />
    <input type="hidden" name="operation" value={operation} />
    <button type="submit" className="sm-action-link" disabled={pending || state === "saved" || state === "removed"}>
      {operation === "save" ? copy.save : copy.remove}
    </button>
    {state && <p role={state === "error" ? "alert" : "status"}>{copy[state]}</p>}
  </form>;
}
