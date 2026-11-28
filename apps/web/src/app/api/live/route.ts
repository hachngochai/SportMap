import {authConfig} from "@/modules/auth/config";
import {v6Capabilities} from "@/config/v6";
import {allowsAuthMutation,createAuthClient} from "@/modules/auth/server";
import {liveReply,liveResponse} from "@/modules/live/response";

export async function POST(request:Request) {
  if (!await allowsAuthMutation()) return liveReply({status:"session"},403);
  const capability = await v6Capabilities();
  if (!capability.live) return liveReply({status:"disabled"},404);
  const client = await createAuthClient({writeCookies:true});
  const config = authConfig();
  return client && config ? liveResponse(request,client,config,undefined,capability.stream) : liveReply({status:"session"},401);
}
