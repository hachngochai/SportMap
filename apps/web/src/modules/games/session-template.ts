import { z } from "zod";
import { briefSchema, type SessionBrief } from "./session-brief.ts";
import { sessionCapacitySchema } from "./session-capacity.ts";
import { storedSessionLocationSchema } from "./session-location.ts";
import { parseAssessment } from "./sport-domain.ts";
import { templateId } from "./session-template-path.ts";

export const templateRows = z.array(z.object({ id: templateId, sport: z.string(), title: z.string() }));
const count = z.number().int().min(0).max(100);
const savedDefaults = z.object({
  version: z.literal(1), title: z.string(), sport: z.string(), preset: z.string().nullable(),
  description: z.string(), assessment: z.unknown(), choices: z.unknown(), brief: z.unknown(),
  capacity: sessionCapacitySchema.nullable(), location: storedSessionLocationSchema.nullable(),
  positions: z.object({ goalkeeper: count, outfield: count }).nullable(),
});
const choicesSchema = z.record(z.string(), z.string());

export function readSessionTemplate(input: unknown) {
  const stored = savedDefaults.parse(input);
  const brief = briefSchema(stored.sport).safeParse(stored.brief);
  const reusableBrief: SessionBrief = brief.success ? brief.data : {};
  const choices = choicesSchema.safeParse(stored.choices);
  return {
    ...stored, brief: reusableBrief,
    choices: choices.success ? choices.data : {}, assessment: parseAssessment(stored.assessment, stored.sport),
  };
}

export type SessionTemplate = ReturnType<typeof readSessionTemplate>;
