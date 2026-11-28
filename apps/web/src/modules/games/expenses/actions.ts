"use server";

import { revalidatePath } from "next/cache";
import { mutationClient } from "@/modules/auth/guard";
import { sessionLocationsEnabled } from "@/config/session-locations";
import { expenseOutcome, readExpenseForm, type ExpenseStatus } from "./contract";

export async function writeSessionExpense(_previous: ExpenseStatus | null, form: FormData): Promise<ExpenseStatus> {
  const parameters = readExpenseForm(form);
  if (!parameters) return "invalid";
  const client = await mutationClient();
  if (!client || !await sessionLocationsEnabled()) return "unavailable";
  const result = await client.rpc("sportmap_write_session_expense", parameters);
  const status = expenseOutcome.safeParse(result.data);
  if (result.error || !status.success) return "error";
  if (status.data === "saved") {
    revalidatePath("/games/" + parameters.target_game + "/expenses");
    revalidatePath("/notifications");
  }
  return status.data;
}
