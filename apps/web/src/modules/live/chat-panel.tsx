"use client";

import Link from "next/link";
import {useRouter} from "next/navigation";
import {useEffect,useRef,useState,type ReactNode} from "react";
import {v6Vi} from "@/i18n/v6-vi";
import {LiveStatus,useSportMapLive} from "./provider";

function nearBottom() {
  const {scrollHeight} = document.documentElement;
  const edge = window.scrollY + (window.visualViewport?.height ?? window.innerHeight);
  return scrollHeight - edge < 210;
}

function isOlderMessageId(candidate: string, baseline: string) {
  if (!/^\d+$/.test(candidate) || !/^\d+$/.test(baseline)) return false;
  return BigInt(candidate) < BigInt(baseline);
}

export function LiveChatPanel({latest, historyHref, children}: {
  latest:string|null; historyHref?:string; children:ReactNode;
}) {
  const {enabled,data,expired} = useSportMapLive();
  const router = useRouter();
  const tail = useRef<HTMLDivElement>(null);
  const follow = useRef(false);
  const previous = useRef<typeof data>(null);
  const [hasNews,setHasNews] = useState(false);
  const lost = expired || data?.access === false;
  const showNews = hasNews && data?.latest !== latest;
  useEffect(() => {
    if (!data) return;
    const before = previous.current;
    previous.current = data;
    if (!data.access) return;
    if (before && before.rights !== data.rights) {
      router.refresh();
      return;
    }
    const changed = !!before && before.revision !== data.revision;
    if (changed && before.latest === data.latest) {
      router.refresh();
      return;
    }
    if (data.latest === latest || (!changed && before)) return;
    if (!historyHref && (data.latest === null || (latest !== null && isOlderMessageId(data.latest, latest)))) {
      router.refresh();
      return;
    }
    const editing = document.activeElement instanceof HTMLElement && document.activeElement.matches("input,textarea,select");
    if (!historyHref && nearBottom() && !editing) {
      follow.current = true;
      router.refresh();
    } else setHasNews(true);
  }, [data,historyHref,latest,router]);
  useEffect(() => {
    if (!follow.current) return;
    follow.current = false;
    tail.current?.scrollIntoView({block:"nearest",behavior:"instant"});
  }, [latest]);
  if (!enabled) return children;
  if (lost) return <p role="alert" className="mt-3 text-sm text-red-800">{expired ? v6Vi.session : v6Vi.live.accessLost}</p>;
  return <div>
    <div className="v6-chat-live-toolbar">
      <LiveStatus/>
      <div className={showNews ? undefined : "invisible"} aria-hidden={!showNews || undefined}>
        {historyHref
          ? <Link className="filter-button" href={historyHref} prefetch={false} tabIndex={showNews?undefined:-1}>{v6Vi.live.newMessages}</Link>
          : <button className="filter-button" type="button" disabled={!showNews} onClick={() => {
            setHasNews(false); follow.current = true; router.refresh();
          }}>{v6Vi.live.newMessages}</button>}
      </div>
      <p role="status" className="sr-only">{showNews ? v6Vi.live.newMessages : ""}</p>
    </div>
    {children}
    <div ref={tail}/>
  </div>;
}
