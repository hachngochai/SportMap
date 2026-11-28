import { z } from "zod";

export const templateId = z.string().regex(/^[1-9]\d{0,18}$/).refine(value =>
  /^\d+$/.test(value) && BigInt(value) <= BigInt("9223372036854775807"));
export const templateGameId = z.string().regex(/^[a-zA-Z0-9-]{1,80}$/);
