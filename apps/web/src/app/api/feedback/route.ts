import {createHmac} from "node:crypto";
import {v6Capabilities} from "@/config/v6";
import {allowsAuthMutation,createAuthClient,getSessionUser,readSessionBoundary} from "@/modules/auth/server";
import {feedbackInput,feedbackRoute,imageBase64Limit} from "@/modules/feedback/contract";
import {feedbackAppVersion,feedbackSecret} from "@/modules/feedback/service";
import {sanitizeFeedbackPng} from "@/modules/feedback/png";
import {readBoundedJson} from "@/modules/map/request-json";

const reply = (status: string, code = 200) => Response.json({status},{status:code,
  headers:{"Cache-Control":"private, no-store","Vary":"Cookie"}});

export async function POST(request: Request) {
  if (!await allowsAuthMutation()) return reply("session",403);
  if (!(await v6Capabilities()).feedback) return reply("unavailable",404);
  const secret = feedbackSecret();
  if (!secret) return reply("unavailable",503);
  if (request.headers.get("content-type")?.split(";")[0].trim().toLowerCase() !== "application/json") return reply("invalid",415);
  const parsed = feedbackInput.safeParse(await readBoundedJson(request,imageBase64Limit+10_000));
  if (!parsed.success) return reply("invalid",400);
  const body = parsed.data;
  if ((await readSessionBoundary() ?? null) !== body.boundary) return reply("session",409);
  const [user, client] = await Promise.all([getSessionUser(),createAuthClient()]);
  if (!client) return reply("unavailable",503);
  if ((user && body.email) || (!body.contact && body.email) || (!user && body.contact && !body.email)) return reply("invalid",400);
  let image:string|null = null;
  if (body.image) {
    try {
      const clean = await sanitizeFeedbackPng(Buffer.from(body.image,"base64"));
      image = Buffer.from(clean).toString("base64");
    } catch { return reply("invalid_image",422); }
  }
  const edgeAddress = process.env.SPORTMAP_RUNTIME === "cloudflare" ? request.headers.get("cf-connecting-ip") : null;
  const bucket = Math.floor(Date.now()/3_600_000);
  const network = createHmac("sha256",secret).update(`${bucket}:${edgeAddress?.slice(0,64) ?? "shared"}`).digest("hex");
  const result = await client.rpc("sportmap_v6_submit_feedback",{
    ingest:secret, ticket_id:body.id, network_key:user ? null : network,
    message_value:body.message, kind_value:body.kind, contact_value:body.contact, guest_contact:body.email,
    details:{...body.context,route:feedbackRoute(body.context.route),version:feedbackAppVersion()}, image_base64:image,
  });
  if (result.error) return reply("unavailable",503);
  if (result.data === "saved") return reply("saved");
  if (result.data === "limited") return reply("limited",429);
  if (result.data === "conflict") return reply("conflict",409);
  if (result.data === "forbidden") return reply("session",403);
  return reply(result.data === "invalid_image" ? "invalid_image" : "invalid",400);
}
