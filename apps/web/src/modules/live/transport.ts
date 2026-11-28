import {livePacketSchema, type LivePacket, type LiveScope} from "./contract.ts";
import {requestDeadline} from "../ui/request-deadline.ts";

export type Connection = "connecting" | "connected" | "reconnecting" | "periodic" | "offline";

export async function connectLive(scope: LiveScope, signal: AbortSignal,
  onValue: (packet: LivePacket) => void, stream: boolean) {
  const deadline = requestDeadline(signal, stream ? 35_000 : 12_000);
  try {
    await readLive(scope,deadline.signal,onValue,stream);
  } finally {
    deadline.dispose();
  }
}

async function readLive(scope: LiveScope, signal: AbortSignal,
  onValue: (packet: LivePacket) => void, stream: boolean) {
  const result = await fetch("/api/live",{
    method:"POST", credentials:"same-origin", cache:"no-store", signal,
    headers:{"Content-Type":"application/json", ...(stream ? {"x-sportmap-live":"stream"} : {})},
    body:JSON.stringify(scope),
  });
  if (result.status === 401 || result.status === 403 || result.status === 404) {
    onValue({id:crypto.randomUUID(),seq:1,value:{status:result.status === 404 ? "disabled" : "session"}});
    return;
  }
  if (!result.ok) throw new Error("Live state unavailable");
  if (!result.headers.get("content-type")?.startsWith("application/x-ndjson")) {
    onValue(livePacketSchema.parse(await result.json()));
    return;
  }
  const reader = result.body?.getReader();
  if (!reader) throw new Error("Missing live stream");
  const decoder = new TextDecoder("utf-8", {fatal:true});
  let buffer = "";
  try {
    for (;;) {
      const {value,done} = await reader.read();
      buffer += done ? decoder.decode() : decoder.decode(value,{stream:true});
      let newline;
      while ((newline = buffer.indexOf("\n")) !== -1) {
        if (newline > 65_536) throw new Error("Oversized live packet");
        onValue(livePacketSchema.parse(JSON.parse(buffer.slice(0,newline))));
        buffer = buffer.slice(newline + 1);
      }
      if (buffer.length > 65_536) throw new Error("Oversized live packet");
      if (done) {
        if (buffer.length) throw new Error("Incomplete live packet");
        break;
      }
    }
  } finally {
    await reader.cancel().catch(() => {});
    reader.releaseLock();
  }
}

export function retryLiveDelay(failures: number, fallback: boolean, jitter = Math.random()) {
  return fallback ? Math.min(25_000,6_000 * 2 ** Math.min(failures,2)) + jitter * 4_000
    : Math.min(10_000,500 * 2 ** Math.min(failures,5)) + jitter * 900;
}

export function snapshotInterval(scope: LiveScope["scope"]) {
  switch (scope) {
    case "session": return 30_000;
    case "game-chat":
    case "direct-chat": return 5_000;
    default: return 15_000;
  }
}
