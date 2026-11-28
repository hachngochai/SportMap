import { z } from "zod";

export function poolMinimumFromForm(form: FormData) {
  return z.string().regex(/^[1-9]\d{1,4}$/).transform(Number).pipe(z.number().int().min(25).max(50000))
    .safeParse(form.get("pool_agree") === "on" ? form.get("pool_minimum_terms") : null);
}
