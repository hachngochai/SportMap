import "server-only";

import { sql } from "drizzle-orm";
import { getDatabase } from "@/db/client";
import {discoveryCatalogQuery} from "@/modules/map/discovery-query";
import type {Country} from "@/modules/map/country";
import type {VenueChoice} from "./venue-picker";
import type { GameField } from "./contracts";
import { discoveryCountryCode } from "@/modules/map/country-config";

export type CreationCatalog = {
  country:Country;
  initialVenue?:VenueChoice;
  sports: { id: string; label: string; maxSlots: number; skillLevels: string[]; fields: GameField[] }[];
  venues: { id: string; label: string; timeZone: string; cityId:string; sportIds: string[] }[];
};

export async function loadPublicVenues(code: string) {
  return getDatabase().execute<CreationCatalog["venues"][number]>(sql`
    select v.id, c.name_vi || ' · ' || v.name || ' · ' || v.area as label,
      c.time_zone as "timeZone", c.id as "cityId", array_agg(vs.sport_id order by vs.sport_id) as "sportIds"
    from sportmap.venues v join sportmap.cities c on c.id = v.city_id
    join sportmap.venue_sports vs on vs.venue_id = v.id
    where c.country_code = ${code} and v.is_public
    group by v.id, c.id
    order by c.name_vi, v.name, v.id
  `);
}

export async function loadCreationCatalog(venueId?:string): Promise<CreationCatalog | null> {
  const db = getDatabase();
  const code = discoveryCountryCode();
  const [policy] = await db.execute<{ enabled: boolean }>(sql`
    select game_creation_enabled as enabled from sportmap.countries where code = ${code}
  `);
  if (!policy?.enabled) return null;

  const [sports, picker] = await Promise.all([
    db.execute<CreationCatalog["sports"][number]>(sql`
      select id, name_vi as label, max_players as "maxSlots", skill_levels as "skillLevels", game_fields as fields
      from sportmap.sports order by sort_order, id
    `),
    loadVenuePickerCatalog(code, venueId),
  ]);
  return picker ? { sports: [...sports], venues: [], ...picker } : null;
}

export async function loadVenuePickerCatalog(code: string, venueId?: string) {
  const db = getDatabase();
  const [row] = await db.execute<{country:Omit<Country,"anchors">;anchors:Country["anchors"]}>(discoveryCatalogQuery(code));
  if (!row) return null;
  const country={...row.country,anchors:row.anchors};
  const [initialVenue]=venueId?await db.execute<VenueChoice>(sql`select v.id,v.name,v.area,c.name_vi as city,c.id as "cityId",c.time_zone as "timeZone",jsonb_build_object('lng',extensions.st_x(v.point),'lat',extensions.st_y(v.point)) as point,(select jsonb_agg(vs.sport_id) from sportmap.venue_sports vs where vs.venue_id=v.id) as "sportIds" from sportmap.venues v join sportmap.cities c on c.id=v.city_id where v.id=${venueId} and v.is_public and c.country_code=${code} and exists(select from sportmap.venue_sports vs where vs.venue_id=v.id) limit 1`):[];
  return { country, initialVenue };
}

export async function readGameCreationErrors(input: {
  target_sport_id: string;
  target_venue_id: string;
  local_start: string;
  slots: number;
  game_level: string;
}, choices: Record<string, string>) {
  const [row] = await getDatabase().execute<{
    maxSlots: number | null;
    skillLevels: string[] | null;
    gameFields: GameField[] | null;
    venueValid: boolean;
    startValid: boolean | null;
  }>(sql`
    with submitted as (select ${input.local_start}::timestamp as local_start)
    select s.max_players as "maxSlots", s.skill_levels as "skillLevels", s.game_fields as "gameFields",
      c.id is not null as "venueValid",
      case when c.id is not null then
        submitted.local_start at time zone c.time_zone > now()
        and submitted.local_start at time zone c.time_zone <= now() + interval '720 hours'
        and ((submitted.local_start at time zone c.time_zone) at time zone c.time_zone) = submitted.local_start
      end as "startValid"
    from submitted
    left join sportmap.sports s on s.id = ${input.target_sport_id}
    left join sportmap.venue_sports vs on vs.sport_id = s.id and vs.venue_id = ${input.target_venue_id}
    left join sportmap.venues v on v.id = vs.venue_id and v.is_public
    left join sportmap.cities c on c.id = v.city_id and exists (
      select from sportmap.countries where code = c.country_code and game_creation_enabled
    )
  `);
  const errors: Record<string, string[]> = {};
  if (row.maxSlots === null) return { target_sport_id: ["invalid"] };
  if (!row.venueValid) errors.target_venue_id = ["invalid"];
  if (row.startValid === false) errors.local_start = ["invalid"];
  if (input.slots > row.maxSlots) errors.slots = ["invalid"];
  if (input.game_level !== "all" && !row.skillLevels?.includes(input.game_level)) errors.game_level = ["invalid"];
  for (const [id, value] of Object.entries(choices)) {
    const field = row.gameFields?.find(item => item.id === id);
    if (!field?.options.some(option => option.id === value)) errors["choice-" + id] = ["invalid"];
  }
  return Object.keys(errors).length ? errors : undefined;
}