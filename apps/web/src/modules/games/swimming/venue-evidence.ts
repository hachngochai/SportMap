import "server-only";

import { sql } from "drizzle-orm";
import { z } from "zod";
import { getDatabase } from "@/db/client";
import { publicRouteLink } from "../outdoor-route";

const poolDepth = z.object({
  minimumCm: z.number().int().positive(), maximumCm: z.number().int().positive(),
  source: publicRouteLink, verifiedOn: z.iso.date(),
});

export type PoolDepth = z.infer<typeof poolDepth>;

export async function verifiedPoolDepth(gameId: string): Promise<PoolDepth | null> {
  const [row] = await getDatabase().execute<{ depth: unknown }>(sql`select sportmap.verified_pool_depth(${gameId}) as depth`);
  return poolDepth.nullable().parse(row.depth);
}
