"use client";

import Link from "next/link";
import {CalendarCheck, ChevronRight, Compass, Sparkles, UsersRound, Zap} from "lucide-react";
import {v6Vi} from "@/i18n/v6-vi";
import {redesignVi} from "@/i18n/redesign-vi";
import {PlayerMiniAvatar} from "@/modules/media/profile-avatar";
import {TabBar} from "@/modules/ui/tab-bar";
import type {PlayerSuggestion} from "./contract";
import type {Sport} from "@/modules/games/contracts";
import {formatGameTime} from "@/i18n/game-time";
import {slotAnchor} from "@/modules/notifications/offer-targets";
import {participationVi} from "@/i18n/participation-vi";

const copy = v6Vi.recommendations;
type SessionCard = {game_id:string;title:string;starts_at:string;time_zone:string;status:"offered"|"needs_reconfirmation"|"confirmed"};
export type DiscoveryActivity = {next:SessionCard|null;urgent:SessionCard|null};
type Mode = "personalized" | "all";

export function DiscoveryViewToggle({selected, onChange}: {selected:Mode; onChange:(mode:Mode)=>void}) {
  return <TabBar className="compact-tabs" label={copy.heading} value={selected}
    items={[
      {id:"personalized",label:copy.personalized,icon:<Sparkles size={15} aria-hidden="true"/>},
      {id:"all",label:copy.all,icon:<Compass size={15} aria-hidden="true"/>},
    ]} onChange={mode=>onChange(mode as Mode)}/>;
}

export function DiscoveryActivityCard({game,urgent=false}: {game:SessionCard;urgent?:boolean}) {
  const href = urgent ? "/my-games#"+slotAnchor(game.game_id) : "/games/"+encodeURIComponent(game.game_id);
  return <article className={urgent?"v6-urgent":"v6-panel v6-next-game"}>
    <div>
      <p className="flex items-center gap-1.5 text-sm font-bold">
        {urgent ? <Zap size={16} aria-hidden="true"/> : <CalendarCheck size={16} aria-hidden="true" className="text-emerald-700"/>}
        <span>{urgent?participationVi.slots.messages[game.status]:copy.nextGame}</span>
      </p>
      <p className="mt-0.5 text-sm">{game.title} · {formatGameTime(game.starts_at,game.time_zone,"vi")}</p>
    </div>
    <Link href={href} className="filter-button" prefetch={false}>{urgent?copy.urgent:v6Vi.open}</Link>
  </article>;
}

export function PlayerSuggestions({players,sports}:{players:PlayerSuggestion[]; sports:Sport[]}) {
  if (!players.length) return null;
  return <section className="v6-panel v6-next-game !block" aria-label={copy.playerHeading}>
    <div className="flex items-center justify-between gap-2">
      <h2 className="text-base font-bold">{copy.playerHeading}</h2><UsersRound size={18} aria-hidden="true"/>
    </div>
    <ul className="mt-2 divide-y divide-slate-200">
      {players.map(player=>{
        const avatarSrc = player.hasAvatar
          ? `/api/players/avatar/${encodeURIComponent(player.id)}/${encodeURIComponent(player.sportId)}${player.avatarTag ? `?v=${encodeURIComponent(player.avatarTag)}` : ""}`
          : undefined;
        return <li key={player.id} className="sm-player-suggestion">
          <PlayerMiniAvatar src={avatarSrc} name={player.name} size={38} />
          <div className="min-w-0">
            <p className="font-bold wrap-anywhere">{player.name}</p>
            <p className="text-xs text-slate-600">{sports.find(sport=>sport.id===player.sportId)?.name.vi} · {copy.reasons[player.reason]}</p>
          </div>
          <Link prefetch={false} href={"/players/"+player.id} className="sm-action-link" aria-label={redesignVi.discover.viewProfile+" "+player.name}>
            <span>{redesignVi.discover.viewProfile}</span><ChevronRight size={17} aria-hidden="true"/>
          </Link>
        </li>;
      })}
    </ul>
    <Link href="/players" prefetch={false} className="filter-button mt-2">{copy.seePlayers}</Link>
  </section>;
}
