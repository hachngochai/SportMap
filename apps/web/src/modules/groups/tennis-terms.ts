import { z } from "zod";

export const tennisFeePeriods = ["month", "quarter"] as const;
export const tennisGroupTerms = z.object({
  version: z.number().int().nonnegative(),
  period: z.enum(tennisFeePeriods).nullable(),
  memberFee: z.number().int().min(0).max(2147483647).nullable(),
  dropinFee: z.number().int().min(0).max(5000000).nullable(),
  duration: z.number().int().min(15).max(720),
  editable: z.boolean(),
}).refine(terms => (terms.period === null) === (terms.memberFee === null));

export type TennisGroupTerms = z.infer<typeof tennisGroupTerms>;
export const tennisTermsOutcome = z.enum(["saved", "invalid", "stale", "forbidden", "error"]);
