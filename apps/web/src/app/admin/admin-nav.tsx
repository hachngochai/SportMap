"use client";

import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { useState } from "react";
import { adminVi as copy } from "@/i18n/admin-vi";
import { PendingNavigation } from "../primary-nav";
import {LayoutDashboard,Users,CalendarDays,MapPin,MessageSquare,ScrollText,ShieldCheck} from "lucide-react";
import {feedbackVi} from "@/i18n/feedback-vi";
const entries = {
  overview: {label: copy.tabs.overview, icon: LayoutDashboard},
  users: {label: copy.tabs.users, icon: Users},
  games: {label: copy.tabs.games, icon: CalendarDays},
  venues: {label: copy.tabs.venues, icon: MapPin},
  audit: {label: copy.tabs.audit, icon: ScrollText},
  moderation: {label: copy.moderation, icon: ShieldCheck},
  feedback: {label: feedbackVi.admin.title, icon: MessageSquare},
};
type Tab = keyof typeof entries;

export function AdminNav({canModerate=false,canAdmin=true,canFeedback=false}:{canModerate?:boolean;canAdmin?:boolean;canFeedback?:boolean}) {
  const pathname=usePathname();
  const query = useSearchParams();
  const route = pathname + "?" + query;
  const value = query.get("tab") ?? "overview";
  const active = pathname==="/moderation"?"moderation":pathname==="/admin/feedback"?"feedback":Object.hasOwn(copy.tabs, value) ? value : "overview";
  const [requested, setRequested] = useState<{ from: string; tab: Tab } | null>(null);
  const displayed = requested?.from === route ? requested.tab : active;
  const groups: {label:string; tabs:Tab[]}[] = canAdmin ? [
    {label:copy.navGroups.overview,tabs:["overview"]},
    {label:copy.navGroups.operations,tabs:canFeedback?["games","venues","feedback"]:["games","venues"]},
    {label:copy.navGroups.administration,tabs:canModerate?["users","moderation"]:["users"]},
    {label:copy.navGroups.system,tabs:["audit"]},
  ] : canModerate ? [{label:copy.navGroups.administration,tabs:["moderation"]}] : [];
  return <nav aria-label={copy.title}>
    {groups.map(group=><div key={group.label} className="admin-nav-group">
      <p className="admin-group-label">{group.label}</p>
      {group.tabs.map(key=>{
        const {label,icon:Icon}=entries[key];
        return <Link key={key} title={label} aria-label={label}
          className={"relative " + (displayed === key ? "primary-button" : "filter-button")}
          aria-current={displayed === key ? "page" : undefined}
          href={key==="moderation"?"/moderation":key==="feedback"?"/admin/feedback":"/admin?tab=" + key}
          prefetch={false} scroll={false}
          onNavigate={() => setRequested({ from: route, tab: key })}>
          <Icon size={19} aria-hidden="true"/>
          <span className="admin-nav-label">{label}</span>
          <PendingNavigation onSettled={() => setRequested(current => current?.tab === key ? null : current)} />
        </Link>;
      })}
    </div>)}
  </nav>;
}
