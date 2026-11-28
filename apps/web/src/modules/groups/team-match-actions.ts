"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { mutationClient } from "@/modules/auth/guard";
import { discoveryCountryCode } from "@/modules/map/country-config";
import { sessionFeeFromForm } from "@/modules/games/session-terms";
import { basketballRoundFromForm } from "@/modules/games/basketball/plan";
import { teamMatchesEnabled } from "./service";
import { matchTerms } from "./football-match";
import { basketballMatchTerms, teamMatchSport } from "./team-match";

const revision = z.string().regex(/^\d{1,10}$/).transform(Number).pipe(z.number().max(2147483647));
const start = z.iso.datetime({ local: true, precision: -1 }).regex(/^\d{4}-\d{2}-\d{2}T(?:[01]\d|2[0-3]):[0-5]\d$/);
const request = z.object({ request: z.uuid(), sport: teamMatchSport });
const existing = request.extend({ invite: z.uuid(), revision });
const command = z.discriminatedUnion("operation", [
  request.extend({ operation: z.literal("propose"), team: z.uuid(), code: z.string().trim().pipe(z.uuid()), start }),
  request.extend({ operation: z.literal("propose_from_post"), team: z.uuid(), intent: z.uuid(), start }),
  existing.extend({ operation: z.literal("revise"), start }),
  existing.extend({ operation: z.enum(["accepted", "declined", "withdrawn", "cancelled"]) }),
]);
const outcome = z.enum(["saved", "invalid", "stale", "full", "unavailable", "unchanged", "limited"]);
export type MatchWriteError = Exclude<z.infer<typeof outcome>, "saved"> | "error";

export async function writeTeamMatch(_prior: MatchWriteError | null, form: FormData): Promise<MatchWriteError> {
  const parsed = command.safeParse(Object.fromEntries(form));
  if (!parsed.success) return "invalid";
  const input = parsed.data;
  const startsMatch = input.operation === "propose" || input.operation === "propose_from_post";
  const changesTerms = startsMatch || input.operation === "revise";
  const fee = changesTerms ? sessionFeeFromForm(form) : null;
  if (fee && !fee.success) return "invalid";
  const venue = form.get("venue");
  const duration = form.get("duration");
  const common = {
    venueId: typeof venue === "string" && venue ? venue : null,
    formatId: form.get("format"), intensity: form.get("intensity"),
    duration: typeof duration === "string" && /^\d{1,3}$/.test(duration) ? Number(duration) : NaN,
    fee: fee?.data,
  };
  const terms = !changesTerms ? null : input.sport === "basketball"
    ? basketballMatchTerms.safeParse({ ...common, basketball: {
      court: form.get("basketball_court_kind"), access: form.get("basketball_access"), round: basketballRoundFromForm(form),
    } })
    : matchTerms.safeParse(common);
  if (terms && !terms.success) return "invalid";
  if (input.operation === "cancelled" && form.get("confirm") !== "on") return "invalid";

  const client = await mutationClient();
  if (!client || !await teamMatchesEnabled()) return "unavailable";
  const country = discoveryCountryCode();
  const result = startsMatch
    ? await (input.operation === "propose"
      ? client.rpc("sportmap_propose_team_match_v2", { country, target_sport: input.sport, request_id: input.request, from_team: input.team,
        code: input.code, local_start: input.start, terms: terms?.data })
      : client.rpc("sportmap_propose_team_match_from_post", { country, target_sport: input.sport, request_id: input.request, from_team: input.team,
        target_intent: input.intent, local_start: input.start, terms: terms?.data }))
    : await client.rpc("sportmap_update_team_match_v2", { country, target_sport: input.sport, invite: input.invite, request_id: input.request,
      expected_revision: input.revision, operation: input.operation, local_start: "start" in input ? input.start : null, terms: terms?.data ?? null });
  const status = outcome.safeParse(result.data);
  if (result.error || !status.success) return "error";
  if (status.data !== "saved") return status.data;
  const path = "/groups/matches/" + (startsMatch ? input.request : input.invite);
  revalidatePath("/groups");
  revalidatePath("/notifications");
  revalidatePath(path);
  redirect(path + "?saved=1");
}
