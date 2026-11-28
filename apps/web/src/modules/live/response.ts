import type {SupabaseClient} from "@supabase/supabase-js";
import type {authConfig} from "../auth/config";
import {readBoundedJson} from "../map/request-json.ts";
import {liveScopeSchema,liveSnapshotSchema,type LiveSnapshot} from "./contract.ts";

function liveHeaders(headers?: Headers) {
  const result = new Headers(headers);
  result.set("Cache-Control","private, no-store, no-transform");
  result.set("Vary","Cookie");
  return result;
}

export const liveReply = (data:unknown,status=200,headers?:Headers) => Response.json(data,{status,headers:liveHeaders(headers)});

function pause(ms:number,signal:AbortSignal) {
  return new Promise<void>(resolve => {
    if (signal.aborted) { resolve(); return; }
    const done = () => { clearTimeout(timer); signal.removeEventListener("abort",done); resolve(); };
    const timer = setTimeout(done,ms);
    signal.addEventListener("abort",done,{once:true});
  });
}

// A pre-validated access token lets the Worker skip building a Supabase client.
export type LiveSource = SupabaseClient | {accessToken:string};
const hasToken = (source:LiveSource): source is {accessToken:string} => typeof (source as {accessToken?:unknown}).accessToken === "string";

export async function liveResponse(request:Request, source:LiveSource,
  config: NonNullable<ReturnType<typeof authConfig>>, headers?:Headers, allowStream=true, shortStream=false) {
  const wantsStream = request.headers.get("x-sportmap-live") === "stream";
  // Older tabs already switch to polling after two failed stream attempts.
  // A successful JSON reply here would make them reconnect at stream cadence.
  if (wantsStream && !allowStream) return liveReply({status:"periodic"},409,headers);
  const parsed = liveScopeSchema.safeParse(await readBoundedJson(request,2600));
  if (!parsed.success) return liveReply({status:"invalid"},400,headers);
  const scope = parsed.data;
  const id = crypto.randomUUID();
  const abort = new AbortController();
  const signal = AbortSignal.any([request.signal,abort.signal]);
  let sequence = 0;
  let cancelled = false;

  try {
    // Resolve cookies before sending headers. The snapshot validates the JWT
    // and the active session on each read, using the same token for this response.
    let token: string|undefined;
    if (hasToken(source)) token = source.accessToken;
    else {
      const {data, error} = await source.auth.getSession();
      if (error && (!error.status || error.status === 429 || error.status >= 500)) {
        return liveReply({error:"unavailable"},503,headers);
      }
      token = data.session?.access_token;
    }
    if (!token) return liveReply({status:"session"},401,headers);
    const bearer = "Bearer " + token;
    async function read(): Promise<LiveSnapshot> {
      const result = await fetch(config.url + "/rest/v1/rpc/sportmap_v6_live_snapshot",{
        method:"POST", cache:"no-store",
        headers:{apikey:config.key, Authorization:bearer, "Content-Type":"application/json"},
        body:JSON.stringify(scope),
        signal:AbortSignal.any([signal,AbortSignal.timeout(4000)]),
      });
      if (result.status === 401 || result.status === 403) {
        await result.body?.cancel().catch(() => {});
        return {status:"session"};
      }
      if (!result.ok) {
        await result.body?.cancel().catch(() => {});
        throw new Error("Live snapshot unavailable");
      }
      return liveSnapshotSchema.parse(await result.json());
    }
    const initial = await read();
    if (initial.status === "disabled") return liveReply(initial,404,headers);
    if (!wantsStream || initial.status !== "ok") {
      return liveReply({id,seq:1,value:initial},200,headers);
    }
    const encoder = new TextEncoder();
    // Workers Free allows 10 ms of CPU per request. Short streams keep one
    // invocation to a handful of snapshot reads; clients simply reconnect.
    const interval = scope.scope === "session" ? 5000 : shortStream ? 2000 : 1400;
    const end = Date.now()+(shortStream ? 10_000 : 22_000);
    let pending:LiveSnapshot|null = initial;
    const stream = new ReadableStream<Uint8Array>({
      async pull(controller) {
        if (sequence) await pause(interval,signal);
        if (cancelled) return;
        if (signal.aborted || Date.now()>=end) { controller.close(); return; }
        try {
          const value = pending ?? await read();
          pending = null;
          if (cancelled) return;
          if (signal.aborted) { controller.close(); return; }
          controller.enqueue(encoder.encode(JSON.stringify({id,seq:++sequence,value})+"\n"));
          if (value.status !== "ok") controller.close();
        } catch (error) {
          if (cancelled) return;
          if (signal.aborted) controller.close();
          else controller.error(error);
        }
      },
      cancel() { cancelled = true; abort.abort(); },
    });
    const streamHeaders = liveHeaders(headers);
    streamHeaders.set("Content-Type","application/x-ndjson");
    streamHeaders.set("Content-Encoding","identity");
    streamHeaders.set("X-Accel-Buffering","no");
    return new Response(stream,{headers:streamHeaders});
  } catch {
    return liveReply({error:"unavailable"},503,headers);
  }
}
