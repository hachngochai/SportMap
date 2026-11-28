import {drizzle} from "drizzle-orm/postgres-js";
import {sql} from "drizzle-orm";
import postgres from "postgres";
import {z} from "zod";
import {authConfig,hasAuthCookie} from "../auth/config.ts";
import {parseRequestCookies,readFreshAccessToken} from "../auth/cookie-session.ts";
import {countryConfigQuery,type CountryConfig} from "../../config/country-flags-query.ts";
import {edgePublicCache} from "../../config/edge-cache.ts";
import {validTimeHorizon} from "../games/time-domain.ts";
import {playCellBounds} from "../players/play-area.ts";
import {recommendationReasons} from "../recommendations/contract.ts";
import {discoveryPageInput,scopedTextSearchInput,venueDiscoveryInput,venueDiscoveryPageInput,type DiscoveryInput,type VenueDiscoveryInput} from "./discovery-input.ts";
import {discoveryScope,InvalidDiscoveryCursor,readDiscoveryCursor,writeDiscoveryCursor} from "./discovery-cursor.ts";
import {discoverGamesQuery,discoverMapVenuesQuery,discoverVenuesQuery,discoveryPlacesQuery,discoveryResultLimit,mapVenuesLimit} from "./discovery-query.ts";
import {normalizePlaceName,placeSearchWords,validSearchText,type SearchPlace} from "./places.ts";
import {previewCountry} from "./country.ts";
import {readBoundedJson} from "./request-json.ts";
import {recognizedSports,sportAliases,type Suggestion} from "./search-suggestions.ts";
import {regionCatalogQuery,suggestionCatalogQuery} from "./suggestion-query.ts";
import type {CatalogVenue} from "./discovery-contract.ts";
import type {SearchRegion} from "./search-region.ts";
import type {Game} from "../games/contracts.ts";

// Discovery reads served at the Worker edge so they never boot Next.js.
// This mirrors the route handlers and discovery/recommendations services for
// the database source; any difference between the two is a bug. Pilot telemetry
// still needs the Next.js handler, so /games defers to it while a pilot key is
// configured, and /recommendations defers when a session cookie needs refresh.
type Env = NodeJS.ProcessEnv & {SPORTMAP_DB?:{connectionString?:string}};
type Ctx = {waitUntil?:(promise:Promise<unknown>)=>void}|undefined;
type Database = ReturnType<typeof drizzle>;

const headers = {"Cache-Control":"no-store"};
const privateHeaders = {"Cache-Control":"private, no-store","Vary":"Cookie"};
const json = (data:unknown,status=200) => Response.json(data,{status,headers});
const privateJson = (data:unknown,status=200) => Response.json(data,{status,headers:privateHeaders});
class UnavailableSearchRegion extends Error {}
class InvalidDiscoveryTime extends Error {}

const recVersion = z.string().regex(/^[a-f0-9]{32}$/);
const recInput = z.strictObject({revision:recVersion,cursor:z.string().max(980).optional()});
const recRanked = z.strictObject({
  id:z.string().min(1).max(160),
  startsAt:z.iso.datetime({precision:6}),
  rank:z.number().int().min(-17).max(27),
  reasons:z.array(z.enum(recommendationReasons)).min(1).max(2),
});
const recCursorSchema = recRanked.omit({reasons:true}).extend({revision:recVersion,anchor:z.iso.datetime({precision:3})});
const recContextSchema = z.object({
  revision:recVersion,city:z.string(),sportIds:z.array(z.string()).nullable(),
  eligible:z.boolean(),personalize:z.boolean(),catalogRevision:z.string().regex(/^\d+$/).optional(),
});
const recResponseSchema = z.object({status:z.literal("ok"),results:z.array(recRanked).max(5)});
const recPageSize = 4;

async function withDatabase<T>(env:Env,ctx:Ctx,run:(db:Database)=>Promise<T>) {
  const client = postgres(env.SPORTMAP_DB!.connectionString!,{max:1,idle_timeout:5,prepare:true,fetch_types:false,connect_timeout:5});
  try {
    return await run(drizzle(client));
  } finally {
    const closing = client.end({timeout:2}).catch(() => {});
    if (ctx?.waitUntil) ctx.waitUntil(closing); else await closing;
  }
}

async function readFlags(env:Env,db:Database) {
  const code = env.DISCOVERY_COUNTRY_CODE ?? "VN";
  const options = {
    wantGroups:false,wantGroupPhotos:false,wantSessionEmail:false,
    wantSessionLocations:env.SPORTMAP_SESSION_LOCATIONS_ENABLED === "true",
    wantAa:env.SPORTMAP_AA_ENABLED === "true",wantSearchV2:env.SPORTMAP_DISCOVERY_V2_ENABLED === "true",
  };
  const [row] = await edgePublicCache("country-flags:" + code + ":" + JSON.stringify(options),
    () => db.execute<CountryConfig>(countryConfigQuery(code,options)),{enabled:env.SPORTMAP_RUNTIME === "cloudflare"});
  return {
    code,
    aa:env.SPORTMAP_AA_ENABLED === "true",
    aaReady:(c => c?.version === 1 && c.ready === true && c.domainVersion === 1 && c.timeVersion === 1)(row?.aaCapability),
    v2:env.SPORTMAP_DISCOVERY_V2_ENABLED === "true",
    v2Ready:(c => c?.version === 2 && c.ready === true)(row?.searchCapability),
    sessionSchema:env.SPORTMAP_SESSION_LOCATIONS_ENABLED === "true",
    sessionLocations:env.SPORTMAP_SESSION_LOCATIONS_ENABLED === "true" && row?.sessionLocationVersion === 1,
  };
}

async function requireSearchRegion(db:Database,area:DiscoveryInput["area"],country:string) {
  if (area.mode !== "region") return;
  const [row] = await db.execute<{valid:boolean}>(sql`select exists(select from sportmap.search_regions where id=${area.regionId} and catalog_version=${area.catalogVersion} and country_code=${country}) as valid`);
  if (!row?.valid) throw new UnavailableSearchRegion();
}

function isJson(request:Request) {
  return request.headers.get("content-type")?.split(";")[0].trim().toLowerCase() === "application/json";
}

async function games(request:Request,env:Env,db:Database) {
  const parsed = discoveryPageInput.safeParse(await readBoundedJson(request,8_192));
  if (!parsed.success) return json({error:"invalid_search"},400);
  const {cursor,...input} = parsed.data;
  const flags = await readFlags(env,db);
  const needsAa = !!(input.domain || input.time), needsV2 = !!input.criteria;
  // Like aaEnabled(): a rollout flag without a ready DB capability is an outage, not a 400.
  if (flags.aa && !flags.aaReady) throw new Error("AA capability is not ready.");
  if (needsV2 && flags.v2 && !flags.v2Ready) throw new Error("Discovery V2 capability is not ready.");
  if ((needsAa && !flags.aa) || (needsV2 && !flags.v2) || (input.criteria?.pickleball && !flags.sessionLocations)) {
    return json({error:"invalid_search"},400);
  }
  const now = new Date();
  if (input.time && !validTimeHorizon(input.time,now,previewCountry.timeZone)) throw new InvalidDiscoveryTime();
  if (input.waitlistOnly && (env.DISCOVERY_WAITLIST_ENABLED !== "true" || authConfig(env) === null)) {
    if (cursor) throw new InvalidDiscoveryCursor();
    return json({results:[],hasMore:false});
  }
  await requireSearchRegion(db,input.area,flags.code);
  const aa = flags.aa && flags.aaReady;
  const scope = discoveryScope("games",flags.code,input,flags.sessionLocations);
  const position = cursor ? readDiscoveryCursor(cursor,"games",scope,input.area.mode,now) : undefined;
  const anchor = position?.anchor ?? now.toISOString();
  const rows = await db.execute<{game:Game;distanceKm:number|null;sortTime:string;skillMatch?:string|null}>(
    discoverGamesQuery(flags.code,input,new Date(anchor),position,aa,flags.sessionLocations,flags.sessionSchema));
  const last = rows.length > discoveryResultLimit ? rows[discoveryResultLimit - 1] : undefined;
  return json({
    results:rows.slice(0,discoveryResultLimit).map(({game,distanceKm,skillMatch}) =>
      ({game,...(distanceKm === null ? {} : {distanceKm}),...(skillMatch ? {skillMatch} : {})})),
    hasMore:Boolean(last),
    nextCursor:last ? writeDiscoveryCursor({kind:"games",scope,anchor,id:last.game.id,startsAt:last.sortTime,distanceKm:last.distanceKm}) : undefined,
  });
}

function isCountryBounds(area: VenueDiscoveryInput["area"]) {
  return area.mode === "bounds"
    && Math.abs(area.bounds.west - previewCountry.bounds.west) < 0.05
    && Math.abs(area.bounds.east - previewCountry.bounds.east) < 0.05
    && Math.abs(area.bounds.south - previewCountry.bounds.south) < 0.05
    && Math.abs(area.bounds.north - previewCountry.bounds.north) < 0.05;
}

async function venues(request:Request,env:Env,db:Database) {
  const parsed = venueDiscoveryPageInput.safeParse(await readBoundedJson(request,2_048));
  if (!parsed.success) return json({error:"invalid_search"},400);
  const {cursor,...input} = parsed.data as VenueDiscoveryInput & {cursor?:string};
  const code = env.DISCOVERY_COUNTRY_CODE ?? "VN";
  await requireSearchRegion(db,input.area,code);
  const schema = env.SPORTMAP_SESSION_LOCATIONS_ENABLED === "true";
  const cacheablePage1 = !cursor && !input.query && !input.cityId && !input.venueId && isCountryBounds(input.area);
  const cacheKey = input.sortCenter
    ? `venues-near:${code}:${input.sportId ?? "all"}:${input.sortCenter.lng.toFixed(2)},${input.sortCenter.lat.toFixed(2)}`
    : `venues-p1:${code}:${input.sportId ?? "all"}`;
  const run = async () => {
    const now = new Date();
    const scope = discoveryScope("venues",code,input,schema);
    const position = cursor ? readDiscoveryCursor(cursor,"venues",scope,input.area.mode,now,Boolean(input.sortCenter)) : undefined;
    const rows = await db.execute<{venue:CatalogVenue;distanceKm:number|null;sortName:string}>(
      discoverVenuesQuery(code,input,position,schema));
    const last = rows.length > discoveryResultLimit ? rows[discoveryResultLimit - 1] : undefined;
    return {
      results:rows.slice(0,discoveryResultLimit).map(({venue,distanceKm}) => distanceKm === null ? {venue} : {venue,distanceKm}),
      hasMore:Boolean(last),
      nextCursor:last ? writeDiscoveryCursor({kind:"venues",scope,anchor:position?.anchor ?? now.toISOString(),id:last.venue.id,sortName:last.sortName,distanceKm:last.distanceKm}) : undefined,
    };
  };
  const payload = cacheablePage1
    ? await edgePublicCache(cacheKey,run,{enabled:env.SPORTMAP_RUNTIME === "cloudflare",ttlMs:60_000})
    : await run();
  return json(payload);
}

async function mapVenues(request:Request,env:Env,db:Database) {
  const parsed = venueDiscoveryInput.safeParse(await readBoundedJson(request,2_048));
  if (!parsed.success) return json({error:"invalid_search"},400);
  const input = parsed.data as VenueDiscoveryInput;
  const code = env.DISCOVERY_COUNTRY_CODE ?? "VN";
  await requireSearchRegion(db,input.area,code);
  const schema = env.SPORTMAP_SESSION_LOCATIONS_ENABLED === "true";
  const isCountryCacheable = !input.query && !input.cityId && !input.venueId && isCountryBounds(input.area);
  const run = async () => {
    const rows = await db.execute<{id:string;lng:number;lat:number;sport:string}>(
      discoverMapVenuesQuery(code,input,schema));
    const truncated = rows.length > mapVenuesLimit;
    const visible = truncated ? rows.slice(0,mapVenuesLimit) : rows;
    return {
      pins: visible.map(row => [row.id,Number(row.lng),Number(row.lat),row.sport] as const),
      total: visible.length,
      truncated,
    };
  };
  const payload = isCountryCacheable
    ? await edgePublicCache(`map-venues:${code}:${input.sportId ?? "all"}`,run,{enabled:env.SPORTMAP_RUNTIME === "cloudflare",ttlMs:180_000})
    : await run();
  return json(payload);
}

async function suggestions(request:Request,env:Env,db:Database) {
  const payload = await readBoundedJson(request,2048);
  let query = "", area: VenueDiscoveryInput["area"] | undefined, activeSportId: string | undefined;
  if (typeof payload === "string") {
    query = payload.trim();
    if (query.length < 2 || !validSearchText(query)) return json({error:"invalid_search"},400);
  } else {
    const parsed = scopedTextSearchInput.safeParse(payload);
    if (!parsed.success) return json({error:"invalid_search"},400);
    query = parsed.data.query;
    area = parsed.data.area;
    activeSportId = parsed.data.sportId;
  }
  const recognized = recognizedSports(query), primary = recognized[0], term = primary?.remainder || query;
  const effectiveSport = primary?.id ?? activeSportId;
  const flags = await readFlags(env,db);
  if (area) await requireSearchRegion(db,area,flags.code);
  const run = async () => {
    const [row] = await db.execute<{
      sports:{id:string;label:string}[];regions:SearchRegion[];venues:(CatalogVenue & {distanceKm?:number|null})[];
      games:{id:string;label:string;area:string}[];regionCoverage:number;
    }>(suggestionCatalogQuery(flags.code,term,effectiveSport,flags.sessionLocations,flags.sessionSchema,area));
    const sports = row?.sports ?? [], regions = row?.regions ?? [], venueRows = row?.venues ?? [], gameRows = row?.games ?? [];
    const found:Suggestion[] = [];
    for (const match of recognized) {
      const sport = sports.find(item => item.id === match.id);
      if (!sport) continue;
      if (match.remainder) for (const region of regions) found.push({kind:"conditions",sportId:sport.id,sportLabel:sport.label,region});
      found.push({kind:"sport",...sport,remainder:match.remainder});
    }
    for (const sport of sports) {
      if (!recognized.some(item => item.id === sport.id)
        && sportAliases[sport.id]?.some(alias => normalizePlaceName(alias).includes(normalizePlaceName(query)))) {
        found.push({kind:"sport",...sport,remainder:""});
      }
    }
    found.push(...regions.map(region => ({kind:"region" as const,region})),
      ...venueRows.map(({distanceKm,...venue}) => ({
        kind:"venue" as const,
        venue:{...venue,photoUrl:venue.photoUrl??undefined,googleMapsCid:venue.googleMapsCid??undefined},
        ...(typeof distanceKm === "number" ? {distanceKm} : {}),
      })),
      ...gameRows.map(game => ({kind:"game" as const,...game})));
    return {suggestions:found,regionCoverage:row?.regionCoverage ?? 0};
  };
  const cacheable = !area && query.length <= 48;
  const result = cacheable
    ? await edgePublicCache(`suggest:${flags.code}:${effectiveSport ?? "all"}:${normalizePlaceName(query)}`,run,{enabled:env.SPORTMAP_RUNTIME === "cloudflare",ttlMs:45_000})
    : await run();
  return json(result);
}

async function regions(request:Request,env:Env,db:Database) {
  const value = await readBoundedJson(request,1024);
  if (typeof value !== "string" || value.trim().length < 2 || !validSearchText(value)) return json({error:"invalid_search"},400);
  const [row] = await db.execute<{regions:unknown[];count:number}>(regionCatalogQuery(env.DISCOVERY_COUNTRY_CODE ?? "VN",value,12));
  if (!Number(row?.count)) return json({error:"catalog_unavailable"},503);
  return json({regions:row.regions,coverage:{count:row.count,geometry:"reference-polygons",profileRule:"cell-center-covered"}});
}

async function places(request:Request,env:Env,db:Database) {
  const payload = await readBoundedJson(request,2048);
  const code = env.DISCOVERY_COUNTRY_CODE ?? "VN";
  const schema = env.SPORTMAP_SESSION_LOCATIONS_ENABLED === "true";
  if (typeof payload === "string") {
    const query = payload.trim();
    if (query.length < 2 || !validSearchText(query)) return json({error:"invalid_search"},400);
    const rows = await db.execute<SearchPlace>(discoveryPlacesQuery(code,placeSearchWords(query),schema));
    return json({places:[...rows]});
  }
  const parsed = scopedTextSearchInput.safeParse(payload);
  if (!parsed.success) return json({error:"invalid_search"},400);
  if (parsed.data.area) await requireSearchRegion(db,parsed.data.area,code);
  const rows = await db.execute<SearchPlace>(discoveryPlacesQuery(
    code,placeSearchWords(parsed.data.query),schema,{area:parsed.data.area,sportId:parsed.data.sportId}));
  return json({places:[...rows]});
}

async function playArea(request:Request,env:Env,db:Database) {
  const cell = await readBoundedJson(request,128);
  if (typeof cell !== "string" || !playCellBounds(cell)) return json({error:"invalid_area"},400);
  const code = env.DISCOVERY_COUNTRY_CODE ?? "VN";
  const cities = await db.execute(sql`with matches as(select c.id,c.name_vi as label,c.search_region_id from sportmap.cities c left join sportmap.search_regions r on r.id=c.search_region_id
    where c.country_code=${code} and case when r.id is not null then extensions.st_covers(r.geometry,extensions.st_centroid(sportmap.play_cell_bounds(${cell}))) else extensions.st_intersects(c.bounds,sportmap.play_cell_bounds(${cell})) end)
    select id,label from matches where search_region_id is not null or not exists(select from matches where search_region_id is not null) order by id limit 8`);
  return json({cities});
}

async function rpcJson(config:NonNullable<ReturnType<typeof authConfig>>,token:string,fn:string,body:Record<string,unknown>={}) {
  const response = await fetch(config.url + "/rest/v1/rpc/" + fn,{
    method:"POST",
    headers:{apikey:config.key,Authorization:"Bearer " + token,"Content-Type":"application/json"},
    body:JSON.stringify(body),cache:"no-store",
  });
  if (!response.ok) {
    await response.body?.cancel().catch(() => {});
    return {ok:false as const,data:null};
  }
  return {ok:true as const,data:await response.json() as unknown};
}

async function v6Enabled(config:NonNullable<ReturnType<typeof authConfig>>,env:Env) {
  if (env.SPORTMAP_V6_ENABLED !== "true") return false;
  try {
    const data = await edgePublicCache("v6:" + config.url,async () => {
      const response = await fetch(config.url + "/rest/v1/rpc/sportmap_v6_capability",{
        method:"POST",
        headers:{apikey:config.key,Authorization:"Bearer " + config.key,"Content-Type":"application/json"},
        body:"{}",cache:"no-store",signal:AbortSignal.timeout(4000),
      });
      if (!response.ok) throw new Error("V6 capability unavailable");
      return await response.json() as {version?:unknown;enabled?:unknown}|null;
    },{enabled:env.SPORTMAP_RUNTIME === "cloudflare"});
    return data?.version === 1 && data.enabled === true;
  } catch {
    return false;
  }
}

function readRecommendationCursor(token:string,revision:string) {
  try {
    const parsed = recCursorSchema.parse(JSON.parse(Buffer.from(token,"base64url").toString("utf8")));
    if (parsed.revision === revision) return parsed;
  } catch { /* Treat malformed and older snapshots alike. */ }
  throw new InvalidDiscoveryCursor();
}

async function recommendations(request:Request,env:Env,ctx:Ctx): Promise<Response|null> {
  const config = authConfig(env);
  if (!config || request.headers.get("origin") !== config.origin) return privateJson({error:"forbidden"},403);
  const cookies = parseRequestCookies(request.headers.get("cookie"));
  if (!hasAuthCookie(cookies)) return privateJson({error:"forbidden"},403);
  const token = readFreshAccessToken(cookies);
  if (!token) return null;

  try {
    const [userRes,accessRes] = await Promise.all([
      fetch(config.url + "/auth/v1/user",{method:"GET",headers:{apikey:config.key,Authorization:"Bearer " + token},cache:"no-store"}),
      rpcJson(config,token,"sportmap_account_access"),
    ]);
    const userBody = userRes.ok ? await userRes.json().catch(() => null) as {id?:unknown}|null : (await userRes.body?.cancel().catch(() => {}),null);
    if (!userBody || typeof userBody.id !== "string") return privateJson({error:"forbidden"},403);
    if (!accessRes.ok) return privateJson({error:"discovery_unavailable"},503);
    if (accessRes.data !== true) return privateJson({error:"forbidden"},403);

    const parsed = recInput.safeParse(await readBoundedJson(request,1200));
    if (!parsed.success) return privateJson({error:"invalid_search"},400);
    if (env.SPORTMAP_V6_ENABLED !== "true" || env.SPORTMAP_SESSION_LOCATIONS_ENABLED !== "true") {
      return privateJson({error:"discovery_unavailable"},503);
    }

    return await withDatabase(env,ctx,async db => {
      const [hasV6,flags,contextRes] = await Promise.all([
        v6Enabled(config,env),
        readFlags(env,db),
        rpcJson(config,token,"sportmap_v6_recommendation_context"),
      ]);
      const context = contextRes.ok ? recContextSchema.safeParse(contextRes.data) : null;
      if (!hasV6 || !flags.sessionLocations || !context?.success || !context.data.eligible) {
        return privateJson({error:"discovery_unavailable"},503);
      }
      const position = parsed.data.cursor ? readRecommendationCursor(parsed.data.cursor,context.data.revision) : null;
      const anchor = position?.anchor ?? new Date().toISOString();
      const country = flags.code;
      const rankRes = await rpcJson(config,token,"sportmap_v6_recommendations",{
        country,expected:context.data.revision,anchored_at:anchor,
        after_rank:position?.rank ?? null,after_time:position?.startsAt ?? null,after_id:position?.id ?? null,
      });
      if (!rankRes.ok) return privateJson({error:"discovery_unavailable"},503);
      if ((rankRes.data as {status?:unknown}|null)?.status === "stale") throw new InvalidDiscoveryCursor();
      const page = recResponseSchema.safeParse(rankRes.data);
      if (!page.success) return privateJson({error:"discovery_unavailable"},503);
      const visible = page.data.results.slice(0,recPageSize);
      if (!visible.length) return privateJson({results:[],hasMore:false,catalogRevision:context.data.catalogRevision});

      const rows = await db.execute<{game:Game}>(discoverGamesQuery(country,
        {area:{mode:"bounds",bounds:previewCountry.bounds}},new Date(anchor),undefined,true,true,true,visible.map(entry => entry.id)));
      const byId = new Map(rows.map(({game}) => [game.id,game]));
      const found = visible.flatMap(entry => {
        const game = byId.get(entry.id);
        return game?.acceptsRequests ? [{game,recommendationReasons:entry.reasons}] : [];
      });
      const last = page.data.results.length > recPageSize ? visible.at(-1) : undefined;
      return privateJson({
        results:found,hasMore:!!last,catalogRevision:context.data.catalogRevision,
        nextCursor:last ? Buffer.from(JSON.stringify({
          id:last.id,startsAt:last.startsAt,rank:last.rank,anchor,revision:context.data.revision,
        })).toString("base64url") : undefined,
      });
    });
  } catch (error) {
    if (error instanceof InvalidDiscoveryCursor) return privateJson({error:"invalid_cursor"},400);
    console.error("Recommendation query failed.");
    return privateJson({error:"discovery_unavailable"},503);
  }
}

const publicHandlers = {suggestions,regions,venues,"map-venues":mapVenues,games,places,"play-area":playArea};
const routes = /^\/api\/discovery\/(suggestions|regions|venues|map-venues|games|places|play-area|recommendations)$/;

export async function workerDiscovery(request:Request,env:Env,ctx:Ctx,url:URL): Promise<Response|null> {
  if (request.method !== "POST" || env.DISCOVERY_SOURCE !== "database" || typeof env.SPORTMAP_DB?.connectionString !== "string") return null;
  const name = routes.exec(url.pathname.replace(/\/+$/,""))?.[1];
  if (!name) return null;
  if (name === "recommendations") return recommendations(request,env,ctx);
  // Pilot receipts are issued by the Next.js handler, which owns the session client.
  if (name === "games" && /^[a-f0-9]{64}$/.test(env.SPORTMAP_PILOT_JOURNEY_KEY ?? "")) return null;
  if (!isJson(request)) return json({error:"unsupported_media_type"},415);
  try {
    return await withDatabase(env,ctx,db => publicHandlers[name as keyof typeof publicHandlers](request,env,db));
  } catch (error) {
    if (error instanceof UnavailableSearchRegion) return json({error:"region_unavailable"},422);
    if (error instanceof InvalidDiscoveryCursor) return json({error:"invalid_cursor"},400);
    if (error instanceof InvalidDiscoveryTime) return json({error:"invalid_search",reason:"invalid_time"},400);
    // Query errors can contain parameter values, including the temporary search pin.
    console.error("Discovery query failed.");
    if (name === "suggestions" || name === "play-area") return json({error:"unavailable"},503);
    if (name === "places") return json({error:"search_unavailable"},503);
    if (name === "regions") return json({error:"catalog_unavailable"},503);
    return json({error:"discovery_unavailable"},503);
  }
}
