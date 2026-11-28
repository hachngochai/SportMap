import {normalizePlaceName,smartSearchGroups} from "./places.ts";
import { sql } from "drizzle-orm";
import type { DiscoveryInput, VenueDiscoveryInput } from "./discovery-input";
import type { GamePosition, VenuePosition } from "./discovery-cursor";
import type { SearchCriteria } from "../games/search-criteria";
import { recruitmentPosition, searchableCapacity } from "../games/positions.ts";

export const discoveryResultLimit = 50;
export const mapVenuesLimit = 25_000;
const searchHorizonHours = 24 * 30;

// The read role also excludes session locations via RLS. Keep the catalog
// projection explicit when the V5 schema is configured, including local QA.
export function catalogLocationScope(hasLocationSchema: boolean) {
  return hasLocationSchema ? sql`and v.session_kind is null` : sql.empty();
}

export function venueSpatialFilter(area: VenueDiscoveryInput["area"]) {
  if(area.mode==="region")return {where:sql`exists(select from sportmap.search_regions r where r.id=${area.regionId} and r.catalog_version=${area.catalogVersion} and r.country_code=c.country_code and extensions.st_covers(r.geometry,v.point))`,distance:sql`null::float8`};
  return area.mode === "radius"
    ? (() => {
        const { lng, lat } = area.center;
        const center = sql`extensions.st_setsrid(extensions.st_makepoint(${lng}::float8, ${lat}::float8), 4326)::extensions.geography`;
        return {
          where: sql`extensions.st_dwithin(v.point::extensions.geography, ${center}, ${area.radiusKm * 1000}::float8)`,
          distance: sql`extensions.st_distance(v.point::extensions.geography, ${center}) / 1000.0`,
        };
      })()
    : {
        where: sql`v.point operator(extensions.&&) extensions.st_makeenvelope(
          ${area.bounds.west}::float8, ${area.bounds.south}::float8,
          ${area.bounds.east}::float8, ${area.bounds.north}::float8, 4326
        )`,
        distance: sql`null::float8`,
      };
}

export function discoverVenuesQuery(countryCode: string, { area, sportId, query, cityId, venueId, sortCenter }: VenueDiscoveryInput, position?: VenuePosition, hasLocationSchema = false) {
  const spatial = venueSpatialFilter(area);
  const sortCenterGeog = area.mode !== "radius" && sortCenter
    ? sql`extensions.st_setsrid(extensions.st_makepoint(${sortCenter.lng}::float8, ${sortCenter.lat}::float8), 4326)::extensions.geography`
    : null;
  const distanceExpr = area.mode === "radius"
    ? spatial.distance
    : sortCenterGeog
      ? sql`extensions.st_distance(v.point::extensions.geography, ${sortCenterGeog}) / 1000.0`
      : sql`null::float8`;
  const hasDistance = area.mode === "radius" || Boolean(sortCenterGeog);
  const name = sql`left(v.name, 160)`;
  const after = position && (hasDistance
    ? sql`and (${distanceExpr}, ${name}, v.id) > (${position.distanceKm}::float8, ${position.sortName}::text, ${position.id}::text)`
    : sql`and (${name}, v.id) > (${position.sortName}::text, ${position.id}::text)`);
  const orderDistance = sortCenterGeog && !position
    ? sql`v.point::extensions.geography operator(extensions.<->) ${sortCenterGeog},`
    : hasDistance
      ? sql`"distanceKm" nulls last,`
      : sql.empty();
  return sql`
    select (jsonb_build_object(
      'id', v.id, 'name', v.name, 'area', v.area, 'city', c.name_vi,
      'point', jsonb_build_object('lng', extensions.st_x(v.point), 'lat', extensions.st_y(v.point)),
      'cityId',c.id,'timeZone',c.time_zone,
      'sportIds', coalesce((select jsonb_agg(vs.sport_id order by vs.sport_id)
        from sportmap.venue_sports vs where vs.venue_id = v.id), '[]'::jsonb)
    ) || case when to_jsonb(v)->>'photo_url' is not null then jsonb_build_object('photoUrl', to_jsonb(v)->>'photo_url') else '{}'::jsonb end
      || case when to_jsonb(v)->>'google_maps_cid' is not null then jsonb_build_object('googleMapsCid', to_jsonb(v)->>'google_maps_cid') else '{}'::jsonb end) as venue, ${distanceExpr} as "distanceKm", ${name} as "sortName"
    from sportmap.venues v
    join sportmap.cities c on c.id = v.city_id
    where v.is_public and c.country_code = ${countryCode} and ${spatial.where}
      ${catalogLocationScope(hasLocationSchema)}
      ${cityId?sql`and c.id=${cityId}`:sql.empty()}
      ${venueId?sql`and v.id=${venueId}`:sql.empty()}
      and ${venueTextFilter(query)}
      ${sportId ? sql`and exists (
        select from sportmap.venue_sports vs where vs.venue_id = v.id and vs.sport_id = ${sportId}
      )` : sql.empty()}
      ${after ?? sql.empty()}
    order by ${orderDistance} "sortName", v.id
    limit ${discoveryResultLimit + 1}
  `;
}

export function discoverMapVenuesQuery(countryCode: string, { area, sportId, query, cityId, venueId }: VenueDiscoveryInput, hasLocationSchema = false) {
  const spatial = venueSpatialFilter(area);
  return sql`
    select
      v.id,
      round(extensions.st_x(v.point)::numeric, 5)::float8 as lng,
      round(extensions.st_y(v.point)::numeric, 5)::float8 as lat,
      coalesce(
        ${sportId ? sql`${sportId}::text` : sql`(select vs.sport_id from sportmap.venue_sports vs where vs.venue_id = v.id order by vs.sport_id limit 1)`},
        'football'
      ) as sport
    from sportmap.venues v
    join sportmap.cities c on c.id = v.city_id
    where v.is_public and c.country_code = ${countryCode} and ${spatial.where}
      ${catalogLocationScope(hasLocationSchema)}
      ${cityId ? sql`and c.id = ${cityId}` : sql.empty()}
      ${venueId ? sql`and v.id = ${venueId}` : sql.empty()}
      and ${venueTextFilter(query)}
      ${sportId ? sql`and exists (
        select from sportmap.venue_sports vs where vs.venue_id = v.id and vs.sport_id = ${sportId}
      )` : sql.empty()}
    limit ${mapVenuesLimit + 1}
  `;
}

export function discoverGamesQuery(countryCode: string, input: DiscoveryInput, now: Date, position?: GamePosition,aa=false,includeSessionLocations=false,hasLocationSchema=includeSessionLocations, onlyIds?: readonly string[]) {
  const { area, sportId, level, hours, tonight, soloOnly, endurance, waitlistOnly } = input;
  const end = new Date(now.getTime() + (hours ?? searchHorizonHours) * 3_600_000);
  const [lower, upper] = endurance?.sport === "cycling" ? ["speed_min", "speed_max"] : ["pace_min", "pace_max"];
  const legacyEndurance = endurance && sql`true
    ${endurance.distanceKm === undefined ? sql.empty() : sql`and (g.brief->>'distance_km')::numeric <= ${endurance.distanceKm}`}
    ${endurance.target === undefined ? sql.empty() : sql`and ${endurance.target}::numeric between (g.brief->>(${lower}::text))::numeric and (g.brief->>(${upper}::text))::numeric`}`;
  const enduranceCriteria = endurance && JSON.stringify({ version: 2, sportId: endurance.sport, metrics: {
    distanceKm: endurance.distanceKm, ...(endurance.sport === "running"
      ? { paceMin: endurance.target, paceMax: endurance.target } : { speedMin: endurance.target, speedMax: endurance.target }),
  } });
  const enduranceCondition = enduranceCriteria && endurance && includeSessionLocations
    ? sql`and (case when g.brief ? ${endurance.sport}::text then sportmap.game_search_match_kind(
        g.sport_id,g.sport_domain,${enduranceCriteria}::jsonb,g.level,g.game_choices,g.brief) is not null else ${legacyEndurance} end)`
    : legacyEndurance ? sql`and (${legacyEndurance})` : sql.empty();
  const localDay = sql`date_trunc('day', ${now.toISOString()}::timestamptz at time zone c.time_zone)`;
  const spatial = venueSpatialFilter(area);
  const after = position && (area.mode === "radius"
    ? sql`and (${spatial.distance}, g.starts_at, g.id) > (${position.distanceKm}::float8, ${position.startsAt}::timestamptz, ${position.id}::text)`
    : sql`and (g.starts_at, g.id) > (${position.startsAt}::timestamptz, ${position.id}::text)`);
  const capacity = sql`case when g.sport_id='football' then sportmap.public_position_capacity(g.id) end`;
  const matches = (criteria: SearchCriteria) => sql`sportmap.game_search_match_kind(g.sport_id,g.sport_domain,
    ${JSON.stringify(criteria)}::jsonb,g.level,g.game_choices,g.brief)`;
  const { criteria } = input;
  const role = includeSessionLocations && criteria?.sportId === "football" ? recruitmentPosition(criteria.context?.position) : undefined;
  let match = criteria ? matches(criteria) : sql`null::text`;
  if (role && criteria) {
    const context = { ...criteria.context };
    delete context.position;
    match = sql`case when recruitment.capacity is null then ${match}
      when (recruitment.capacity->${role}::text->>${searchableCapacity(waitlistOnly)}::text)::integer > 0
      then ${matches({ ...criteria, context })} end`;
  }

  return sql`
    select jsonb_build_object(
      'id', g.id, 'sportId', g.sport_id,
      'title', jsonb_build_object('vi', g.title_vi, 'en', g.title_en),
      'startsAt', to_char(g.starts_at at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"'),
      'openSlots', g.open_slots, 'level', g.level, 'brief', g.brief, 'assessment',${aa||input.domain?sql`g.sport_domain`:sql`null`}, 'choices', sportmap.game_choice_labels(s.game_fields, g.game_choices),
      ${includeSessionLocations?sql`'positions', ${role ? sql`recruitment.capacity` : capacity},`:sql.empty()}
      'acceptsRequests', g.accepts_requests, 'timeZone', c.time_zone,
      'rawChoices',g.game_choices,
      'venue', jsonb_build_object(
        'id', v.id, 'name', v.name, 'area', v.area, 'city', c.name_vi,
        ${includeSessionLocations?sql`'kind', coalesce(v.session_kind,'catalog'),`:sql.empty()}
        'point', jsonb_build_object('lng', extensions.st_x(v.point), 'lat', extensions.st_y(v.point))
      )
    ) as game, ${spatial.distance} as "distanceKm",
      ${match} as "skillMatch",
      to_char(g.starts_at at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.US"Z"') as "sortTime"
    from ${waitlistOnly ? sql`sportmap.discovery_waitlist_games` : sql`sportmap.games`} g
    join sportmap.sports s on s.id = g.sport_id
    join ${includeSessionLocations?sql`sportmap.discovery_game_locations`:sql`sportmap.venues`} v on v.id = g.venue_id
    join sportmap.cities c on c.id = v.city_id
    ${role ? sql`cross join lateral (select ${capacity} as capacity) recruitment` : sql.empty()}
    where c.country_code = ${countryCode}
      and v.is_public
      ${catalogLocationScope(hasLocationSchema && !includeSessionLocations)}
      ${waitlistOnly ? sql.empty() : sql`and g.status = 'open' and g.open_slots > 0`}
      and g.starts_at >= ${now.toISOString()}::timestamptz
      and g.starts_at < ${end.toISOString()}::timestamptz
      and ${spatial.where}
      and ${textNameFilter(input.query,sql`concat_ws(' ',g.title_vi,g.title_en,v.name,${includeSessionLocations?sql`v.area,`:sql.empty()}c.name_vi,(select src.aliases::text from sportmap.venue_public_sources src where src.venue_id=v.id))`)}
      ${tonight ? sql`and g.starts_at >= ((${localDay} + interval '18 hours') at time zone c.time_zone)
        and g.starts_at < ((${localDay} + interval '1 day') at time zone c.time_zone)` : sql.empty()}
      ${input.venueId ? sql`and v.id = ${input.venueId}` : sql.empty()}
      ${onlyIds ? sql`and g.id in (${sql.join(onlyIds.map(id => sql`${id}`), sql`, `)})` : sql.empty()}
      ${sportId ? sql`and g.sport_id = ${sportId}` : sql.empty()}
      ${soloOnly ? sql`and g.accepts_requests and g.game_choices->>'solo-recruitment' = 'open'
        and s.game_fields @> '[{"id":"solo-recruitment"}]'::jsonb` : sql.empty()}
      ${enduranceCondition}
      ${level ? sql`and g.level in (${level}, 'all')` : sql.empty()}
      ${input.domain?sql`and sportmap.sport_domain_matches(g.sport_domain,${JSON.stringify(input.domain)}::jsonb)`:sql.empty()}
      ${criteria?sql`and ${match} is not null`:sql.empty()}
      ${input.time?sql`and sportmap.game_time_matches(g.starts_at,c.time_zone,${now.toISOString()}::timestamptz,${JSON.stringify(input.time)}::jsonb)`:sql.empty()}
      ${after ?? sql.empty()}
    order by "distanceKm" nulls last, g.starts_at, g.id
    limit ${discoveryResultLimit + 1}
  `;
}

export function discoveryCountryQuery(countryCode: string) {
  return sql`
    select jsonb_build_object(
      'name', jsonb_build_object('vi', name_vi, 'en', name_en),
      'timeZone', time_zone, 'currency', currency,
      'bounds', jsonb_build_object(
        'west', extensions.st_xmin(bounds), 'south', extensions.st_ymin(bounds),
        'east', extensions.st_xmax(bounds), 'north', extensions.st_ymax(bounds)
      )
    ) as country, game_creation_enabled as "gameCreationEnabled", player_discovery_enabled as "playerDiscoveryEnabled",
      core_features_enabled as "coreFeaturesEnabled", waitlist_enabled as "waitlistEnabled"
    from sportmap.countries where code = ${countryCode}
  `;
}

export function discoveryAnchorsQuery(countryCode: string) {
  return sql`
    select id, name_vi as label,
      jsonb_build_object('lng', extensions.st_x(center), 'lat', extensions.st_y(center)) as point
    from sportmap.cities where country_code = ${countryCode}
    order by name_vi, id
  `;
}

export const discoverySportsQuery = sql`
  select id, jsonb_build_object('vi', name_vi, 'en', name_en) as name, icon, color, skill_levels as "skillLevels",
    game_fields @> '[{"id":"solo-recruitment"}]'::jsonb as "soloRecruitment"
  from sportmap.sports order by sort_order, id
`;

export function discoveryCatalogQuery(countryCode: string) {
  return sql`
    select country.*,
      (select coalesce(jsonb_agg(a), '[]'::jsonb) from (${discoveryAnchorsQuery(countryCode)}) a) as anchors,
      (select coalesce(jsonb_agg(s), '[]'::jsonb) from (${discoverySportsQuery}) s) as sports
    from (${discoveryCountryQuery(countryCode)}) country
  `;
}

const accented = "àáạảãâầấậẩẫăằắặẳẵèéẹẻẽêềếệểễìíịỉĩòóọỏõôồốộổỗơờớợởỡùúụủũưừứựửữỳýỵỷỹđ";
const plain = "aaaaaaaaaaaaaaaaaeeeeeeeeeeeiiiiiooooooooooooooooouuuuuuuuuuuyyyyyd";
export function foldedPlaceName(expression: ReturnType<typeof sql>) {
  return sql`translate(lower(normalize(${expression})),${accented},${plain})`;
}

function likePattern(term: string) {
  return "%" + term.replace(/[!%_]/g, "!$&") + "%";
}

export function textGroupsFilter(groups: readonly (readonly string[])[], expression: ReturnType<typeof sql>) {
  if (!groups.length) return sql`true`;
  const folded = foldedPlaceName(expression);
  return sql.join(
    groups.map((alts) =>
      alts.length === 1
        ? sql`${folded} like ${likePattern(alts[0])} escape '!'`
        : sql`(${sql.join(alts.map((alt) => sql`${folded} like ${likePattern(alt)} escape '!'`), sql` or `)})`,
    ),
    sql` and `,
  );
}

/**
 * Index-accelerated venue text matcher: evaluates the pg_trgm GIN indexed expression
 * `foldedPlaceName(v.name || ' ' || v.area)` first, falling back to city name or public aliases.
 */
export function venueTextFilter(queryOrWords: string | readonly string[] | undefined) {
  const groups = smartSearchGroups(queryOrWords ?? "");
  if (!groups.length) return sql`true`;
  const venueFolded = foldedPlaceName(sql`v.name || ' ' || v.area`);
  const cityFolded = foldedPlaceName(sql`c.name_vi || ' ' || c.name_en`);
  return sql.join(
    groups.map((alts) => {
      const venueOr = sql.join(alts.map((alt) => sql`${venueFolded} like ${likePattern(alt)} escape '!'`), sql` or `);
      const cityOr = sql.join(alts.map((alt) => sql`${cityFolded} like ${likePattern(alt)} escape '!'`), sql` or `);
      const aliasOr = sql.join(alts.map((alt) => sql`${foldedPlaceName(sql`src.aliases::text`)} like ${likePattern(alt)} escape '!'`), sql` or `);
      return sql`((${venueOr}) or (${cityOr}) or exists (select 1 from sportmap.venue_public_sources src where src.venue_id = v.id and (${aliasOr})))`;
    }),
    sql` and `,
  );
}

export function textNameFilter(query: string | undefined, expression: ReturnType<typeof sql>) {
  const groups = smartSearchGroups(query ?? "");
  return textGroupsFilter(groups, expression);
}

export function placeRelevanceRank(queryOrWords: string | readonly string[], primaryExpr: ReturnType<typeof sql>) {
  const phrase = typeof queryOrWords === "string"
    ? normalizePlaceName(queryOrWords)
    : queryOrWords.map(normalizePlaceName).filter(Boolean).join(" ");
  const groups = smartSearchGroups(queryOrWords);
  if (!phrase || !groups.length) return sql`4`;
  const foldedPrimary = foldedPlaceName(primaryExpr);
  return sql`case
    when ${foldedPrimary} = ${phrase} then 0
    when strpos(${foldedPrimary}, ${phrase}) = 1 then 1
    when strpos(${foldedPrimary}, ${phrase}) > 0 then 2
    when ${textGroupsFilter(groups, primaryExpr)} then 3
    else 4
  end`;
}

export type PlacesQueryOptions = {
  area?: VenueDiscoveryInput["area"];
  sportId?: string;
};

// Only public catalog rows are searched. Search terms use literal accent-folded matching + Vietnamese shorthand synonyms.
export function discoveryPlacesQuery(
  countryCode: string,
  words: readonly string[],
  hasLocationSchema = false,
  options?: PlacesQueryOptions,
) {
  const groups = smartSearchGroups(words);
  if (!groups.length) return sql`select null::text as id, null::text as label, null::jsonb as point where false`;
  const spatial = options?.area ? venueSpatialFilter(options.area) : null;
  const includeDistance = Boolean(options?.area?.mode === "radius");
  const cityRank = placeRelevanceRank(words, sql`c.name_vi`);
  const venueRank = placeRelevanceRank(words, sql`v.name`);

  if (!options) {
    return sql`
      with places as (
        select 'city:' || c.id as id, c.name_vi as label,
          c.name_vi || ' ' || c.name_en as search_text, c.center as point, c.id as city_id,
          ${cityRank} as rel_rank, 0 as kind_rank, 0 as quality_rank
        from sportmap.cities c where c.country_code = ${countryCode}
        union all
        select 'venue:' || v.id, v.name || ' · ' || v.area || ' · ' || c.name_vi,
          concat_ws(' ', v.name, v.area, c.name_vi, c.name_en, src.aliases::text), v.point, c.id,
          ${venueRank} as rel_rank, 1 as kind_rank,
          case when to_jsonb(v)->>'photo_url' is not null then 0 when to_jsonb(v)->>'google_maps_cid' is not null then 1 else 2 end as quality_rank
        from sportmap.venues v join sportmap.cities c on c.id = v.city_id
        left join sportmap.venue_public_sources src on src.venue_id = v.id
        where v.is_public and c.country_code = ${countryCode}
        ${catalogLocationScope(hasLocationSchema)}
      )
      select id, label, jsonb_build_object('lng', extensions.st_x(point), 'lat', extensions.st_y(point)) as point, city_id as "cityId"
      from places where ${textGroupsFilter(groups, sql`search_text`)}
      order by rel_rank, kind_rank, quality_rank, length(label), label, id limit 8
    `;
  }

  return sql`
    with scoped_venues as (
      select 'venue:' || v.id as id,
        concat_ws(' · ', v.name, nullif(v.area, ''), c.name_vi) as label,
        v.point, c.id as city_id,
        ${spatial ? spatial.distance : sql`null::float8`} as distance_km,
        ${venueRank} as rel_rank,
        case when to_jsonb(v)->>'photo_url' is not null then 0 when to_jsonb(v)->>'google_maps_cid' is not null then 1 else 2 end as quality_rank
      from sportmap.venues v join sportmap.cities c on c.id = v.city_id
      left join sportmap.venue_public_sources src on src.venue_id = v.id
      where v.is_public and c.country_code = ${countryCode}
        ${catalogLocationScope(hasLocationSchema)}
        ${spatial ? sql`and ${spatial.where}` : sql.empty()}
        ${options.sportId ? sql`and exists (select from sportmap.venue_sports vs where vs.venue_id = v.id and vs.sport_id = ${options.sportId})` : sql.empty()}
        and ${textGroupsFilter(groups, sql`concat_ws(' ', v.name, v.area, c.name_vi, c.name_en, src.aliases::text)`)}
      order by rel_rank, distance_km nulls last, quality_rank, length(v.name), v.name, v.id
      limit 8
    ),
    matching_cities as (
      select 'city:' || c.id as id, c.name_vi as label,
        c.center as point, c.id as city_id,
        null::float8 as distance_km,
        ${cityRank} as rel_rank,
        0 as quality_rank
      from sportmap.cities c
      where c.country_code = ${countryCode}
        and ${textGroupsFilter(groups, sql`c.name_vi || ' ' || c.name_en`)}
      order by rel_rank, c.name_vi, c.id
      limit 4
    ),
    combined as (
      select id, label, point, city_id, distance_km, 0 as group_order, rel_rank, quality_rank from scoped_venues
      union all
      select id, label, point, city_id, distance_km, 1 as group_order, rel_rank, quality_rank from matching_cities
    )
    select id, label,
      jsonb_build_object('lng', extensions.st_x(point), 'lat', extensions.st_y(point)) as point,
      city_id as "cityId"
      ${includeDistance ? sql`, round(distance_km::numeric, 2)::float8 as "distanceKm"` : sql.empty()}
    from combined
    order by group_order, rel_rank, distance_km nulls last, quality_rank, label, id
    limit 12
  `;
}
