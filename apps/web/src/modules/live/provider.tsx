"use client";

import {createContext,useCallback,useContext,useEffect,useMemo,useRef,useState,type ReactNode} from "react";
import {usePathname,useRouter} from "next/navigation";
import {connectLive,retryLiveDelay,snapshotInterval,type Connection} from "./transport";
import {latestLivePacket,livePacketSchema,liveScopeForPath,type LiveData,type LivePacket,type LiveScope} from "./contract";
import {v6Vi} from "@/i18n/v6-vi";
import { LivePulsePill } from "@/modules/ui/live-pulse-pill";

type LiveContext = {
  enabled:boolean;
  connection:Connection;
  data:LiveData|null;
  unread:number;
  expired:boolean;
  watchCards:(ids:string[])=>void;
  setNavigationPending:(pending:boolean)=>void;
};

const ignore = () => {};
const Context = createContext<LiveContext>({
  enabled:false,connection:"connecting",data:null,unread:0,expired:false,watchCards:ignore,setNavigationPending:ignore,
});
const channelPrefix = "sportmap-live-v6";

export function LiveProvider({boundary,stream,children}: {boundary:string;stream:boolean;children:ReactNode}) {
  const path = usePathname();
  const router = useRouter();
  const [cards,setCards] = useState<string[]>([]);
  const [navigationPending,setNavigationPending] = useState(false);
  const key = JSON.stringify(liveScopeForPath(path,cards));
  const scope = useMemo(() => JSON.parse(key) as LiveScope,[key]);
  const [state,setState] = useState<{key:string;connection:Connection;data:LiveData|null;unread:number;expired:boolean}>({
    key,connection:"connecting",data:null,unread:0,expired:false,
  });
  const watchCards = useCallback((ids:string[]) => {
    const next = [...new Set(ids)].slice(0,24).sort();
    setCards(previous => previous.join("|") === next.join("|") ? previous : next);
  }, []);

  useEffect(() => {
    if (navigationPending) return;
    let controller:AbortController|null = null;
    let timer:ReturnType<typeof setTimeout>|undefined;
    let stopped = false;
    let pagePaused = false;
    let loaded = document.readyState === "complete";
    let failures = 0;
    let fallback = false;
    let attempts = 0;
    let latest:LivePacket|null = null;
    let lastSnapshot = -Infinity;
    const interval = snapshotInterval(scope.scope);
    const lockKey = channelPrefix + ":" + boundary + ":" + key;
    const channel = typeof BroadcastChannel !== "undefined" && navigator.locks ? new BroadcastChannel(lockKey) : null;
    const active = () => !stopped && !pagePaused && loaded && document.visibilityState === "visible" && navigator.onLine;
    const connection = (next:Connection) => setState(prior => prior.key===key && prior.connection===next ? prior : {
      key, data:prior.key===key ? prior.data : null, unread:prior.expired ? 0 : prior.unread,
      expired:prior.key===key && prior.expired, connection:next,
    });
    function consume(packet:LivePacket, mode:Connection, snapshotAge=0) {
      if (!active() || !latestLivePacket(latest,packet)) return;
      latest = packet;
      const value = packet.value;
      if (value.status === "session" || value.status === "disabled") {
        setState({key,connection:"offline",data:null,unread:0,expired:value.status === "session"});
        stopped = true;
        controller?.abort();
        channel?.close();
        if (value.status === "disabled") router.refresh();
        return;
      }
      if (value.status !== "ok") return;
      if (!stream) lastSnapshot = performance.now()-snapshotAge;
      setState(prior => {
        const previous = prior.key === key ? prior.data : null;
        if (previous && prior.connection === mode && previous.revision === value.revision &&
          previous.rights === value.rights &&
          previous.inbox === value.inbox && previous.catalog === value.catalog && previous.unread === value.unread &&
          previous.access === value.access && JSON.stringify(previous.slots) === JSON.stringify(value.slots)) return prior;
        return {key,connection:mode,data:value,unread:value.unread,expired:false};
      });
    }
    if (channel) channel.onmessage = event => {
      if (!stream && event.data?.requestSnapshot === true) {
        const snapshotAge = performance.now()-lastSnapshot;
        if (active() && latest?.value.status === "ok" && snapshotAge < interval) {
          channel.postMessage({packet:latest,periodic:true,snapshotAge});
        }
        return;
      }
      const packet = livePacketSchema.safeParse(event.data?.packet);
      const age = event.data?.snapshotAge;
      if (packet.success) consume(packet.data,event.data.periodic === true ? "periodic" : "connected",
        typeof age === "number" && age >= 0 && age < interval ? age : 0);
    };

    function stop() { clearTimeout(timer); controller?.abort(); controller = null; }
    function schedule() {
      if (active()) {
        if (!stream) {
          const wait = failures ? retryLiveDelay(failures,true) : Math.max(0,interval - (performance.now()-lastSnapshot)) + 150;
          timer = setTimeout(run,wait);
          return;
        }
        const firstSnapshot = fallback && attempts===0;
        timer = setTimeout(run,firstSnapshot ? retryLiveDelay(1,false) : retryLiveDelay(failures,fallback));
      }
    }
    function run() {
      if (!active()) return;
      const request = new AbortController();
      controller = request;
      const read = async () => {
        if (request.signal.aborted || !active()) return;
        // A snapshot from the tab holding the lock also satisfies this read.
        if (!stream && performance.now()-lastSnapshot < interval) return;
        let packets = 0;
        const periodic = !stream || (fallback && attempts++ % 5 !== 4);
        try {
          await connectLive(scope,request.signal,packet => {
            if (request.signal.aborted) return;
            packets++;
            channel?.postMessage({packet,periodic});
            consume(packet,periodic ? "periodic" : "connected");
          },!periodic);
          if (!packets) throw new Error("No live packets");
          failures = 0;
          if (!periodic) fallback = false;
        } catch {
          if (request.signal.aborted) return;
          failures++;
          if (stream && failures>=2 && !fallback) {
            fallback = true;
            attempts = 0;
          }
          connection("reconnecting");
        }
      };
      const operation = channel ? navigator.locks.request(lockKey,{signal:request.signal},read) : read();
      void operation.catch(() => {}).finally(() => {
        if (controller !== request) return;
        controller = null;
        schedule();
      });
    }
    function visibility() {
      stop();
      if (active()) {
        connection(latest ? "reconnecting" : "connecting");
        timer = setTimeout(run,400);
        if (!stream) channel?.postMessage({requestSnapshot:true});
      } else {
        lastSnapshot = -Infinity;
        if (!navigator.onLine) connection("offline");
      }
    }
    function pausePage() { pagePaused = true; lastSnapshot = -Infinity; stop(); }
    function showPage() { loaded = true; pagePaused = false; visibility(); }
    function sessionChange(event:StorageEvent) {
      if (event.key !== "sportmap:session-changed" || !event.newValue || event.newValue === boundary) return;
      setState({key,connection:"offline",data:null,unread:0,expired:true});
      stopped = true;
      stop();
      channel?.close();
    }
    visibility();
    document.addEventListener("visibilitychange",visibility);
    window.addEventListener("pagehide",pausePage);
    window.addEventListener("pageshow",showPage);
    window.addEventListener("offline",visibility);
    window.addEventListener("online",visibility);
    window.addEventListener("storage",sessionChange);
    return () => {
      stopped = true;
      stop();
      channel?.close();
      document.removeEventListener("visibilitychange",visibility);
      window.removeEventListener("pagehide",pausePage);
      window.removeEventListener("pageshow",showPage);
      window.removeEventListener("offline",visibility);
      window.removeEventListener("online",visibility);
      window.removeEventListener("storage",sessionChange);
    };
  }, [boundary,key,navigationPending,scope,stream,router]);

  const active = state.key === key ? state : null;
  const connectionState = active?.connection ?? "connecting";
  const activeData = active?.data ?? null;
  const activeExpired = !!active?.expired;
  const activeUnread = state.expired ? 0 : (activeData?.unread ?? state.unread);
  const contextValue = useMemo<LiveContext>(() => ({
    enabled: true,
    connection: connectionState,
    data: activeData,
    unread: activeUnread,
    expired: activeExpired,
    watchCards,
    setNavigationPending,
  }), [connectionState, activeData, activeUnread, activeExpired, watchCards]);
  return <Context.Provider value={contextValue}>{children}</Context.Provider>;
}

export function useSportMapLive() {
  return useContext(Context);
}

export function LiveStatus() {
  const live = useSportMapLive();
  if (!live.enabled) return null;
  return <LivePulsePill connection={live.connection} expired={live.expired} />;
}

export function LiveRouteRefresh({showStatus=true}: {showStatus?:boolean} = {}) {
  const {data,expired} = useSportMapLive();
  const router = useRouter();
  const path = usePathname();
  const ref = useRef<{path:string;revision:string|null}|null>(null);
  useEffect(() => {
    if (!data) return;
    const changed = ref.current?.path === path && ref.current.revision !== data.revision;
    ref.current = {path,revision:data.revision};
    if (changed) router.refresh();
  }, [data,path,router]);
  useEffect(() => { if (expired) router.refresh(); }, [expired,router]);
  return <>{expired ? <p role="alert" className="text-sm text-red-800">{v6Vi.session}</p> : showStatus && <LiveStatus/>}</>;
}
