import "server-only";

import { sql } from "drizzle-orm";
import { z } from "zod";
import { getDatabase } from "@/db/client";

const courtEvidence = z.array(z.object({
  label: z.string(),
  surface: z.enum(["hard", "clay", "grass", "synthetic"]),
  source: z.url({ protocol: /^https$/ }),
  verifiedOn: z.iso.date(),
}));

export type TennisCourtEvidence = z.infer<typeof courtEvidence>;

export async function verifiedTennisCourts(gameId: string, labels: string[]): Promise<TennisCourtEvidence> {
  const keys = labels.map(label => label.toLowerCase());
  const rows = await getDatabase().execute(sql`
    select f.court_label as label, f.surface, f.source_url as source,
      to_char(f.verified_at at time zone 'Asia/Ho_Chi_Minh','YYYY-MM-DD') as "verifiedOn"
    from sportmap.games g join sportmap.verified_tennis_courts f on f.venue_id=g.venue_id
    where g.id=${gameId} and lower(f.court_label) in (${sql.join(keys.map(key => sql`${key}`),sql`, `)})
    order by f.court_label
  `);
  return courtEvidence.parse(rows);
}
