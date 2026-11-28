"use server";

import {z} from "zod";
import {revalidatePath} from "next/cache";
import {v6Capabilities} from "@/config/v6";
import {mutationClient} from "@/modules/auth/guard";
import {readSessionBoundary} from "@/modules/auth/server";
import {goals} from "@/modules/preferences/appearance";
import {discoveryModes} from "@/modules/players/types";
import {playCellBounds} from "@/modules/players/play-area";
import {parseAssessment} from "@/modules/games/sport-domain";
import {availabilitySchema, canonicalAvailability} from "@/modules/games/time-domain";
import type {OnboardingResult} from "./contract";

const slug = z.string().regex(/^[a-z0-9-]{1,80}$/);
const request = z.object({
  expected: z.number().int().nonnegative(),
  requestKey: z.uuid(),
  command: z.enum(["sports","area","finish","defer"]),
  boundary: z.uuid().nullable(),
});

const sportsSchema = z.array(slug).min(1).max(5).refine(sports => new Set(sports).size === sports.length);
const areaSchema = z.object({
  city: slug, cell: z.string().refine(cell => !!playCellBounds(cell)).nullable(), mode: z.enum(discoveryModes),
});

function stepInput(command: z.infer<typeof request>["command"], form: FormData): {input: object} | {error: string} {
  if (command === "defer") return {input:{}};
  if (command === "sports") {
    const name = z.string().trim().min(1).max(32).safeParse(form.get("nickname"));
    const sports = sportsSchema.safeParse(form.getAll("sports"));
    const goal = z.enum(goals).nullable().safeParse(form.get("goal") || null);
    if (!name.success) return {error:"nickname"};
    if (!sports.success) return {error:"sport_ids"};
    if (!goal.success) return {error:"invalid"};
    return {input:{name:name.data, sports:sports.data, goal:goal.data}};
  }
  if (command === "area") {
    const area = areaSchema.safeParse({city:form.get("city"), cell:form.get("play_cell") || null, mode:form.get("mode")});
    if (!area.success) return {error:area.error.issues[0]?.path[0] === "city" ? "target_city" : "target_cell"};
    if (!area.data.cell && area.data.mode !== "hidden") return {error:"target_cell"};
    return {input:area.data};
  }
  if (form.get("skip") === "1") return {input:{}};
  const domains: Record<string, NonNullable<ReturnType<typeof parseAssessment>>[]> = {};
  try {
    for (const [key, raw] of form.entries()) {
      if (!key.startsWith("domains-")) continue;
      const sport = slug.safeParse(key.slice(8));
      if (!sport.success || typeof raw !== "string" || raw.length > 6000 || Object.keys(domains).length >= 5) return {error:"invalid"};
      const values = z.array(z.unknown()).max(8).parse(JSON.parse(raw));
      const parsed = values.map(value => parseAssessment(value,sport.data,"profile"));
      if (parsed.some(value => !value)) return {error:"sport_domains." + sport.data};
      domains[sport.data] = parsed.filter(value => value !== null && value !== undefined);
    }
    const raw = String(form.get("availability") ?? "null");
    if (raw.length > 6000) return {error:"availability"};
    const value = JSON.parse(raw);
    const availability = value === null ? null : canonicalAvailability(availabilitySchema.parse(value));
    return {input:{availability, domains}};
  } catch {
    return {error:"availability"};
  }
}

export async function saveOnboarding(metadata: unknown, form: FormData): Promise<OnboardingResult> {
  const parsed = request.safeParse(metadata);
  if (!parsed.success) return {error:"invalid"};
  const {expected, requestKey, command, boundary} = parsed.data;
  if (!(await v6Capabilities()).enabled || (await readSessionBoundary() ?? null) !== boundary) return {error:"session"};
  const client = await mutationClient();
  if (!client) return {error:"session"};
  const body = stepInput(command, form);
  if ("error" in body) return body;
  const result = await client.rpc("sportmap_v6_save_onboarding", {
    expected, request_key:requestKey, command, input:body.input,
  });
  if (result.data?.status === "ready") revalidatePath("/", "layout");
  else if (command === "defer" && !result.error && result.data && !("error" in result.data)) revalidatePath("/");
  return result.error || !result.data ? {error:"network"} : result.data as OnboardingResult;
}
