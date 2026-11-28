import {sql} from "drizzle-orm";
import { catalogLocationScope, foldedPlaceName, placeRelevanceRank, textNameFilter, venueSpatialFilter, venueTextFilter } from "./discovery-query.ts";
import { normalizePlaceName } from "./places.ts";
import type { VenueDiscoveryInput } from "./discovery-input";

export function regionSuggestionsQuery(country: string, query: string, limit = 6) {
  const name = normalizePlaceName(query);
  const searchable = sql`concat_ws(' ',r.label,r.aliases::text,parent.label)`;
  return sql`
    with ranked as (
      select r.id, r.kind, r.label, r.parent_id, parent.label as parent_label, r.catalog_version, r.source_url, r.geometry,
        case when ${foldedPlaceName(sql`r.label`)} = ${name} or exists (
          select from jsonb_array_elements_text(r.aliases) as aliases(value)
          where ${foldedPlaceName(sql`aliases.value`)} = ${name}
        ) then 0 when strpos(${foldedPlaceName(searchable)}, ${name}) > 0 then 1 else 2 end as rank
      from sportmap.search_regions r left join sportmap.search_regions parent on parent.id = r.parent_id
      where r.country_code = ${country} and ${textNameFilter(query, searchable)}
      order by rank, case r.kind when 'province' then 0 else 1 end, r.label, r.id limit ${limit}
    )
    select id, kind, label, parent_id as "parentId", parent_label as "parentLabel", catalog_version as "catalogVersion",
      source_url as "sourceUrl",
      jsonb_build_object('lng',extensions.st_x(center),'lat',extensions.st_y(center)) as point,
      jsonb_build_object('west',extensions.st_xmin(geometry),'south',extensions.st_ymin(geometry),
        'east',extensions.st_xmax(geometry),'north',extensions.st_ymax(geometry)) as "cameraBounds"
    from ranked cross join lateral (select extensions.st_pointonsurface(geometry) as center) location
    order by rank, case kind when 'province' then 0 else 1 end, label, id`;
}

export function venueSuggestionsQuery(
  country: string,
  query: string,
  sport?: string,
  hasLocationSchema = false,
  area?: VenueDiscoveryInput["area"],
) {
  const rank = placeRelevanceRank(query, sql`v.name`);
  const spatial = area ? venueSpatialFilter(area) : null;
  const distExpr = area?.mode === "radius" && spatial ? spatial.distance : null;
  const inAreaOrder = spatial ? sql`case when ${spatial.where} then 0 else 1 end,` : sql.empty();
  const distOrder = distExpr ? sql`${distExpr} nulls last,` : sql.empty();

  return sql`select v.id, v.name, v.area, c.name_vi as city, c.id as "cityId", c.time_zone as "timeZone",
    jsonb_build_object('lng', extensions.st_x(v.point), 'lat', extensions.st_y(v.point)) as point,
    coalesce((select jsonb_agg(s.sport_id order by s.sport_id) from sportmap.venue_sports s where s.venue_id = v.id), '[]') as "sportIds",
    to_jsonb(v)->>'photo_url' as "photoUrl",
    to_jsonb(v)->>'google_maps_cid' as "googleMapsCid"
    ${distExpr ? sql`, round(${distExpr}::numeric, 1)::float8 as "distanceKm"` : sql.empty()}
    from sportmap.venues v join sportmap.cities c on c.id = v.city_id
    where v.is_public and c.country_code = ${country}
    ${catalogLocationScope(hasLocationSchema)}
    and ${venueTextFilter(query)}
    ${sport ? sql`and exists(select from sportmap.venue_sports vs where vs.venue_id = v.id and vs.sport_id = ${sport})` : sql.empty()}
    order by ${inAreaOrder} ${rank}, ${distOrder}
      case when to_jsonb(v)->>'photo_url' is not null then 0 when to_jsonb(v)->>'google_maps_cid' is not null then 1 else 2 end,
      length(v.name), v.name, v.id
    limit 8`;
}

export function gameSuggestionsQuery(country:string,query:string,sport?:string,includeSessionLocations=false,hasLocationSchema=includeSessionLocations){return sql`select g.id,g.title_vi as label,concat_ws(' · ',v.name,v.area,c.name_vi) as area from sportmap.games g join ${includeSessionLocations?sql`sportmap.discovery_game_locations`:sql`sportmap.venues`} v on v.id=g.venue_id join sportmap.cities c on c.id=v.city_id where g.status='open' and g.open_slots>0 and g.starts_at>now() and g.starts_at<now()+interval '30 days' and v.is_public and c.country_code=${country}
 ${catalogLocationScope(hasLocationSchema && !includeSessionLocations)}
 and ${textNameFilter(query,sql`concat_ws(' ',g.title_vi,g.title_en,v.name${includeSessionLocations?sql`,v.area`:sql.empty()},c.name_vi)`)} ${sport?sql`and g.sport_id=${sport}`:sql.empty()} order by g.starts_at,g.id limit 4`;}

export function suggestionCatalogQuery(
  country: string,
  term: string,
  sportId?: string,
  includeSessionLocations = false,
  hasLocationSchema = includeSessionLocations,
  area?: VenueDiscoveryInput["area"],
) {
  return sql`
 select
  coalesce((select jsonb_agg(s) from (select id, name_vi as label from sportmap.sports order by sort_order, id) s), '[]'::jsonb) as sports,
  coalesce((select jsonb_agg(r) from (${regionSuggestionsQuery(country, term)}) r), '[]'::jsonb) as regions,
  coalesce((select jsonb_agg(v) from (${venueSuggestionsQuery(country, term, sportId, hasLocationSchema, area)}) v), '[]'::jsonb) as venues,
  coalesce((select jsonb_agg(g) from (${gameSuggestionsQuery(country, term, sportId, includeSessionLocations, hasLocationSchema)}) g), '[]'::jsonb) as games,
  (select count(*)::int from sportmap.search_regions where country_code = ${country}) as "regionCoverage"
`;}

export function regionCatalogQuery(country:string,query:string,limit=12){return sql`
 select
  coalesce((select jsonb_agg(r) from (${regionSuggestionsQuery(country, query, limit)}) r), '[]'::jsonb) as regions,
  (select count(*)::integer from sportmap.search_regions where country_code=${country}) as count
`;}
