import {z} from "zod";
import {v6Capabilities} from "@/config/v6";
import {createAuthClient,getSessionUser} from "@/modules/auth/server";

const headers = {"Cache-Control":"private, no-store","Vary":"Cookie","X-Content-Type-Options":"nosniff",
  "Content-Security-Policy":"default-src 'none'; sandbox","Cross-Origin-Resource-Policy":"same-origin"};

export async function GET(_request: Request,{params}:{params:Promise<{ticketId:string}>}) {
  const id = z.uuid().safeParse((await params).ticketId);
  if (!id.success || !(await v6Capabilities()).feedback || !await getSessionUser()) {
    return new Response(null,{status:404,headers});
  }
  const result = await (await createAuthClient())?.rpc("sportmap_v6_feedback_image",{ticket_id:id.data});
  if (!result?.data || typeof result.data !== "string") return new Response(null,{status:404,headers});
  return new Response(Buffer.from(result.data,"base64"),{headers:{...headers,"Content-Type":"image/png",
    "Content-Disposition":'inline; filename="sportmap-feedback.png"'}});
}
