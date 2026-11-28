"use client";

import { useActionState, type ReactNode } from "react";
import { unstable_rethrow } from "next/navigation";
import { sessionExpenseVi as copy } from "@/i18n/session-expense-vi";
import { writeSessionExpense } from "./actions";
import type { ExpenseStatus } from "./contract";

export function ExpenseForm({ gameId, itemId, version, requestId, operation, children }: {
  gameId: string; itemId: string; version: number; requestId: string;
  operation: "save" | "void" | "external" | "respond"; children: ReactNode;
}) {
  const [result, submit] = useActionState(async (prior: ExpenseStatus | null, data: FormData) => {
    try {
      return await writeSessionExpense(prior, data);
    } catch (error) {
      unstable_rethrow(error);
      return "error" as const;
    }
  }, null);
  return <form action={submit} className="grid gap-2" onReset={event => event.preventDefault()}>
    <input type="hidden" name="target_game" value={gameId} />
    <input type="hidden" name="item_id" value={itemId} />
    <input type="hidden" name="expected_version" value={version} />
    <input type="hidden" name="request_id" value={requestId} />
    <input type="hidden" name="operation" value={operation} />
    {children}
    {result && <p role={result === "saved" ? "status" : "alert"} className={result === "saved" ? "text-sm text-emerald-800" : "text-sm text-rose-800"}>
      {copy[result]}
    </p>}
  </form>;
}
