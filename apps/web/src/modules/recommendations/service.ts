import "server-only";
import {cache} from "react";
import {z} from "zod";
import {getDatabase} from "@/db/client";
import {v6Capabilities} from "@/config/v6";
import {sessionLocationsEnabled} from "@/config/session-locations";
import {createAuthClient, getSessionUser} from "@/modules/auth/server";
import {discoverGamesQuery} from "@/modules/map/discovery-query";
import {InvalidDiscoveryCursor} from "@/modules/map/discovery-cursor";
import {discoveryCountryCode} from "@/modules/map/country-config";
import {previewCountry} from "@/modules/map/country";
import type {Bounds} from "@/modules/map/search";
import type {DiscoveryResponse} from "@/modules/map/discovery-contract";
import type {Game} from "@/modules/games/contracts";
import {recommendationReasons,type PlayerSuggestion} from "./contract";

const version = z.string().regex(/^[a-f0-9]{32}$/);
const ranked = z.strictObject({
  id:z.string().min(1).max(160),
  startsAt:z.iso.datetime({precision:6}),
  rank:z.number().int().min(-17).max(27),
  reasons:z.array(z.enum(recommendationReasons)).min(1).max(2),
});
const cursorSchema = ranked.omit({reasons:true}).extend({revision:version, anchor:z.iso.datetime({precision:3})});
const contextSchema = z.object({revision:version, city:z.string(), sportIds:z.array(z.string()).nullable(),
  eligible:z.boolean(), personalize:z.boolean(), catalogRevision:z.string().regex(/^\d+$/).optional()});
const responseSchema = z.object({status:z.literal("ok"), results:z.array(ranked).max(5)});
const pageSize = 4;

export const readRecommendationContext = cache(async () => {
  const [capability, user, sessionLocations] = await Promise.all([
    v6Capabilities(), getSessionUser(), sessionLocationsEnabled(),
  ]);
  if (!capability.enabled || !user || !sessionLocations) return null;
  const result = await (await createAuthClient())?.rpc("sportmap_v6_recommendation_context");
  const parsed = contextSchema.safeParse(result?.data);
  return parsed.success ? {...parsed.data, sportIds:parsed.data.sportIds ?? []} : null;
});

const playerSuggestions = z.array(z.object({
  id:z.uuid(),
  name:z.string().max(32),
  sportId:z.string(),
  reason:z.enum(["sport","level"]),
  hasAvatar:z.boolean().optional(),
  avatarTag:z.string().max(32).nullable().optional(),
})).max(3);
export async function loadPlayerSuggestions(): Promise<PlayerSuggestion[]> {
  if (!(await readRecommendationContext())?.eligible) return [];
  const response = await (await createAuthClient())?.rpc("sportmap_v6_player_suggestions");
  return playerSuggestions.safeParse(response?.data).data ?? [];
}

function readCursor(token: string, revision: string) {
  try {
    const parsed = cursorSchema.parse(JSON.parse(Buffer.from(token,"base64url").toString("utf8")));
    if (parsed.revision === revision) return parsed;
  } catch { /* Treat malformed and older snapshots alike. */ }
  throw new InvalidDiscoveryCursor();
}

export class RecommendationsUnavailable extends Error {}

export async function searchRecommendations(bounds: Bounds = previewCountry.bounds, cursor?: string): Promise<DiscoveryResponse> {
  const context = await readRecommendationContext();
  if (!context?.eligible) throw new RecommendationsUnavailable();
  const client = await createAuthClient();
  const position = cursor ? readCursor(cursor, context.revision) : null;
  const anchor = position?.anchor ?? new Date().toISOString();
  const country = discoveryCountryCode();
  const rank = await client?.rpc("sportmap_v6_recommendations", {
    country, expected:context.revision, anchored_at:anchor,
    after_rank:position?.rank ?? null, after_time:position?.startsAt ?? null, after_id:position?.id ?? null,
  });
  if (rank?.data?.status === "stale") throw new InvalidDiscoveryCursor();
  const page = responseSchema.safeParse(rank?.data);
  if (!page.success) throw new RecommendationsUnavailable();
  const visible = page.data.results.slice(0,pageSize);
  if (!visible.length) return {results:[],hasMore:false,catalogRevision:context.catalogRevision};

  // Hydrate at most one page from the same public projection as manual discovery.
  const rows = await getDatabase().execute<{game:Game}>(discoverGamesQuery(country,
    {area:{mode:"bounds",bounds}},new Date(anchor),undefined,true,true,true,visible.map(result => result.id)));
  const byId = new Map(rows.map(({game}) => [game.id,game]));
  const found = visible.flatMap(entry => {
    const game = byId.get(entry.id);
    return game?.acceptsRequests ? [{game,recommendationReasons:entry.reasons}] : [];
  });
  const last = page.data.results.length > pageSize ? visible.at(-1) : undefined;
  return {
    results:found, hasMore:!!last, catalogRevision:context.catalogRevision,
    nextCursor:last ? Buffer.from(JSON.stringify({
      id:last.id, startsAt:last.startsAt, rank:last.rank, anchor, revision:context.revision,
    })).toString("base64url") : undefined,
  };
}
