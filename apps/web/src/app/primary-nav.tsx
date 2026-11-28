"use client";

import Link, { useLinkStatus } from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useCallback, useEffect, useRef, useState, useTransition } from "react";
import { Bell, CalendarDays, Compass, UsersRound } from "lucide-react";
import { productVi as copy } from "@/i18n/product-vi";
import { currentSection, navigationPaths, navigationSource } from "./navigation";
import { rememberTabScroll, tabRouteKey } from "./tab-scroll-memory";
import {useSportMapLive} from "@/modules/live/provider";
import {v6Vi} from "@/i18n/v6-vi";
import {cueMascot} from "@/modules/ui/mascot-motion";

const sectionMascotCue = {
  explore: "scout",
  players: "wave",
  activity: "whistle",
  inbox: "cheer_celebrate",
} as const;

const links = [
  { section: "explore", Icon: Compass },
  { section: "players", Icon: UsersRound },
  { section: "activity", Icon: CalendarDays },
  { section: "inbox", Icon: Bell },
] as const;
type MainSection = typeof links[number]["section"];

function useCurrentSection() {
  const pathname = usePathname();
  const query = useSearchParams();
  const sources = query.getAll("from");
  return currentSection(pathname, navigationSource(sources.length === 1 ? sources[0] : undefined));
}

export function PendingNavigation({ onSettled }: { onSettled?: () => void } = {}) {
  const { pending } = useLinkStatus();
  const wasPending = useRef(false);
  useEffect(() => {
    if (pending) wasPending.current = true;
    else if (wasPending.current) { wasPending.current = false; onSettled?.(); }
  }, [pending, onSettled]);
  return pending ? <span className="nav-pending" role="status" aria-label={copy.loadingPage} /> : null;
}

function NavigationCaption({label,pending}: {label:string;pending:boolean}) {
  return <span className="nav-caption">
    <span className={pending ? "invisible" : undefined} aria-hidden="true">{label}</span>
    <span className={pending ? undefined : "invisible"} data-nav-pending={pending || undefined}
      role={pending ? "status" : undefined} aria-hidden={!pending} aria-label={pending ? copy.openingSection(label) : undefined}>{copy.opening}</span>
  </span>;
}

export function PrimaryNav({ canSignIn }: { canSignIn: boolean }) {
  const active = useCurrentSection();
  const pathname = usePathname();
  const query = useSearchParams().toString();
  const route = tabRouteKey(pathname, query);
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [requested,setRequested] = useState<MainSection|null>(null);
  const {unread,setNavigationPending} = useSportMapLive();
  const movingTo = useRef<MainSection|null>(null);
  const nextIntent = useRef<MainSection|null>(null);
  const navigate = useCallback((section:MainSection) => {
    const target = navigationPaths[section];
    movingTo.current = section;
    rememberTabScroll(route,target);
    setRequested(section);
    setNavigationPending(true);
    startTransition(() => router.push(target,{scroll:false}));
  },[route,router,setNavigationPending,startTransition]);

  useEffect(() => {
    if (pending || !movingTo.current) return;
    movingTo.current = null;
    const next = nextIntent.current;
    nextIntent.current = null;
    if (next && navigationPaths[next] !== (next === "explore" ? pathname : route)) navigate(next);
    else {
      setRequested(null);
      setNavigationPending(false);
    }
  },[pending,navigate,pathname,requested,route,setNavigationPending]);

  useEffect(() => {
    function restoreHistory() {
      movingTo.current = null;
      nextIntent.current = null;
      setRequested(null);
      setNavigationPending(false);
    }
    window.addEventListener("popstate",restoreHistory);
    return () => window.removeEventListener("popstate",restoreHistory);
  },[setNavigationPending]);

  function choose(section:MainSection) {
    cueMascot(sectionMascotCue[section]);
    if (movingTo.current) {
      nextIntent.current = section === movingTo.current ? null : section;
      setRequested(section);
    } else if (navigationPaths[section] !== (section === "explore" ? pathname : route)) navigate(section);
  }

  const displayed = requested ?? active;
  return (
    <nav aria-label={copy.navigation} className="primary-nav">
      {links.map(({ section, Icon }) => {
        const contents = <><Icon size={20} aria-hidden="true" /><span>{copy.sections[section]}</span></>;
        if (section !== "explore" && !canSignIn) {
          return <span key={section} className="nav-item" role="link" aria-disabled="true" aria-describedby="preview-nav-note">{contents}</span>;
        }
        return (
          <Link key={section} className="nav-item" data-section={section} prefetch={false}
            aria-label={copy.sections[section] + (section==="inbox" && unread ? " · " + v6Vi.live.unread(unread===100?"99+":String(unread)):"")}
            href={navigationPaths[section]} scroll={false}
            onNavigate={event => { event.preventDefault(); choose(section); }}
            aria-current={displayed === section ? "location" : undefined}>
            <Icon size={20} aria-hidden="true" />
            {section==="inbox"&&unread>0&&<span className="v6-unread" aria-hidden="true">{unread===100?"99+":unread}</span>}
            <NavigationCaption label={copy.sections[section]} pending={requested === section}/>
          </Link>
        );
      })}
    </nav>
  );
}
