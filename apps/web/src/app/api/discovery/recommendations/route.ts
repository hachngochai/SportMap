import {z} from "zod";
import {getSessionUser, allowsAuthMutation} from "@/modules/auth/server";
import {readBoundedJson} from "@/modules/map/request-json";
import {InvalidDiscoveryCursor} from "@/modules/map/discovery-cursor";
import {searchRecommendations} from "@/modules/recommendations/service";

const input = z.strictObject({revision:z.string().regex(/^[a-f0-9]{32}$/), cursor:z.string().max(980).optional()});
const respond = (data: unknown, status = 200) => Response.json(data,{
  status, headers:{"Cache-Control":"private, no-store","Vary":"Cookie"},
});

export async function POST(request: Request) {
  if (!await allowsAuthMutation() || !await getSessionUser()) return respond({error:"forbidden"},403);
  const parsed = input.safeParse(await readBoundedJson(request,1200));
  if (!parsed.success) return respond({error:"invalid_search"},400);
  try {
    return respond(await searchRecommendations(undefined,parsed.data.cursor));
  } catch (error) {
    if (error instanceof InvalidDiscoveryCursor) return respond({error:"invalid_cursor"},400);
    return respond({error:"discovery_unavailable"},503);
  }
}
