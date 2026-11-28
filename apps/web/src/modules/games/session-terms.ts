import { z } from "zod";

export const sessionFee = z.discriminatedUnion("cost", [
  z.strictObject({ cost: z.enum(["unknown", "free", "shared"]) }),
  z.strictObject({ cost: z.literal("estimate"), amount: z.number().int().min(1).max(5000000), unit: z.enum(["person", "session"]) }),
]);
export function sessionFeeFromForm(form: FormData) {
  const cost = form.get("fee");
  const amount = form.get("amount");
  return sessionFee.safeParse(cost === "estimate" ? { cost, unit: form.get("unit"),
    amount: typeof amount === "string" && /^\d{1,7}$/.test(amount) ? Number(amount) : NaN } : { cost });
}

export const sessionTerms = z.strictObject({
  title: z.string().min(3).max(96),
  description: z.string().max(500),
  fee: sessionFee,
});

export type SessionTerms = z.infer<typeof sessionTerms>;
export const editableSessionTerms = z.object({ terms: sessionTerms, revision: z.number().int().nonnegative() });
