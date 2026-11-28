"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { mutationClient } from "@/modules/auth/guard";
import { sessionLocationsEnabled } from "@/config/session-locations";
import { discoveryCountryCode } from "@/modules/map/country-config";
import { tennisFeePeriods, tennisTermsOutcome } from "./tennis-terms";

const integer = (max: number) => z.string().regex(/^\d{1,10}$/).transform(Number).pipe(z.number().int().min(0).max(max));
const blank = z.literal("").transform(() => null);
const fee = (max: number) => z.union([blank, integer(max)]);
const input = z.object({
  target_group: z.uuid(),
  request_id: z.uuid(),
  expected_version: integer(2147483646),
  chosen_period: z.union([blank, z.enum(tennisFeePeriods)]),
  member_price: fee(2147483647),
  dropin_price: fee(5000000),
  slot_duration: integer(720).refine(number => number >= 15),
}).refine(terms => (terms.chosen_period === null) === (terms.member_price === null));

type Outcome = z.infer<typeof tennisTermsOutcome>;
export async function updateTennisGroupTerms(_previous: Outcome | null, form: FormData): Promise<Outcome> {
  const data = input.safeParse(Object.fromEntries(form));
  if (!data.success) return "invalid";
  if (!await sessionLocationsEnabled()) return "forbidden";
  const client = await mutationClient();
  if (!client) return "forbidden";
  const result = await client.rpc("sportmap_save_tennis_group_terms", { country: discoveryCountryCode(), ...data.data });
  const outcome = tennisTermsOutcome.safeParse(result.data);
  if (result.error || !outcome.success) return "error";
  if (outcome.data !== "saved") return outcome.data;
  const path = "/groups/" + data.data.target_group;
  revalidatePath(path);
  redirect(path + "?pricing=saved");
}
