import { z } from "zod";
import { outdoorText } from "../outdoor-route.ts";

const positiveMinor = z.number().int().min(1).max(2147483647);
const minor = z.number().int().min(0).max(2147483647);
const personKey = z.templateLiteral([z.enum(["player", "guest"]), ":", z.uuid()]);
const time = z.iso.datetime({ offset: true });
const version = z.number().int().nonnegative();
const reaction = z.enum(["accepted", "disputed"]);

export const expenseSheet = z.object({
  title: z.string(), host: z.boolean(), canAdd: z.boolean(), currency: z.string().regex(/^[A-Z]{3}$/), timeZone: z.string(),
  people: z.array(z.object({ key: personKey, label: z.string() })),
  items: z.array(z.object({
    id: z.uuid(), version, termsVersion: version,
    label: z.string(), total: positiveMinor.nullable(), voidReason: z.string().nullable(), changedAt: time,
    shares: z.array(z.object({
      key: personKey.nullable(), label: z.string().nullable(), amount: positiveMinor, recorded: minor,
      reaction: reaction.nullable(), note: z.string().nullable(),
    })),
    history: z.array(z.object({ version, label: z.string(), total: positiveMinor.nullable(), amount: positiveMinor.nullable(), changedAt: time })),
  })),
});
export type ExpenseSheet = z.infer<typeof expenseSheet>;

export const expenseOutcome = z.enum(["saved", "stale", "invalid", "unavailable", "has_recording"]);
export type ExpenseStatus = z.infer<typeof expenseOutcome> | "error";

const operation = z.enum(["save", "void", "external", "respond"]);
const command = z.object({
  target_game: z.string().regex(/^[a-zA-Z0-9-]{1,80}$/), item_id: z.uuid(), request_id: z.uuid(),
  expected_version: z.string().regex(/^\d{1,10}$/).transform(Number).pipe(minor), operation,
});
const minorFromForm = z.string().regex(/^\d{1,10}$/).transform(Number).pipe(minor);
const nonEmptyMinorFromForm = minorFromForm.pipe(positiveMinor);
const distinctPeople = z.array(personKey).min(1).max(101).refine(items => new Set(items).size === items.length);

export function readExpenseForm(form: FormData) {
  const request = command.safeParse(Object.fromEntries(form));
  if (!request.success) return null;
  let payload;
  switch (request.data.operation) {
    case "save":
      payload = z.object({ label: outdoorText(100, 2), total: nonEmptyMinorFromForm, people: distinctPeople }).safeParse({
        label: String(form.get("label") ?? "").trim(), total: form.get("total"), people: form.getAll("people"),
      });
      break;
    case "external":
      payload = z.object({ person: personKey, amount: minorFromForm }).safeParse({ person: form.get("person"), amount: form.get("amount") });
      break;
    case "void":
      payload = z.object({ reason: outdoorText(160, 3) }).safeParse({ reason: String(form.get("reason") ?? "").trim() });
      break;
    case "respond": {
      const value = reaction.safeParse(form.get("reaction"));
      if (!value.success) return null;
      payload = z.object({ reaction, note: outdoorText(240, value.data === "disputed" ? 3 : 0) }).safeParse({
        reaction: value.data, note: String(form.get("note") ?? "").trim(),
      });
      break;
    }
  }
  return payload.success ? { ...request.data, payload: payload.data } : null;
}
