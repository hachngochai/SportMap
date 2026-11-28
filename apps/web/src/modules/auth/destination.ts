import {playerSearchState} from "../players/search-input.ts";
import {isPlayerProfilePath} from "../players/public-profile-path.ts";
import { intentDestination } from "../matching/destination.ts";
import { meetingGroupPath, meetingGroupQuery } from "../groups/meeting-group.ts";
import { templateGameId, templateId } from "../games/session-template-path.ts";
import { creationArea, creationAreaPath } from "../games/creation-area.ts";
const gameActionPath = /^\/games\/[a-zA-Z0-9-]{1,80}(?:\/(?:join|edit|chat|contact|attendance|cover|guest|guests|lineup|court-turns|result|expenses|handover))?$/;

export function playerSearchPath(sport: unknown) {
  return typeof sport === "string" && sport.length <= 64 && /^[a-z0-9]+(?:-[a-z0-9]+)*$/.exec(sport)?.[0] === sport
    ? "/players?sport=" + sport
    : "/players";
}

export function signInDestination(value: unknown): string {
  return parseDestination(value, 0);
}

function parseDestination(value: unknown, depth: number): string {
  if (value === "/" || value === "/feedback" || value === "/admin/feedback") return value;
  if (depth === 0 && typeof value === "string" && value.length < 18000 && value.startsWith("/onboarding?next=")) {
    const params = new URLSearchParams(value.slice("/onboarding?".length));
    const next = params.get("next");
    if (params.size === 1 && next && !next.startsWith("/onboarding") && parseDestination(next, depth + 1) === next) {
      return "/onboarding?next=" + encodeURIComponent(next);
    }
  }
  if (typeof value === "string" && /^\/account\/pickleball-rating(?:\?game=[a-zA-Z0-9-]{1,80})?$/.exec(value)?.[0] === value) return value;
  if (value === "/groups/new-meeting") return value;
  if (typeof value === "string" && value.startsWith("/groups/new-meeting?") && value.length < 180 && !value.includes("#")) {
    const params = new URLSearchParams(value.slice("/groups/new-meeting?".length));
    const query = meetingGroupQuery.safeParse(Object.fromEntries(params));
    if (query.success && params.size === new Set(params.keys()).size) return meetingGroupPath(query.data);
  }
  if(typeof value==="string"&&/^\/venues\/propose(?:\?venue=[a-zA-Z0-9-]{1,80})?$/.test(value))return value;
  if(typeof value==="string"&&value.length<=12000&&value.startsWith('/players?')&&!value.includes('#')){
    const params=new URLSearchParams(value.slice(9)),entries=[...params];
    if(entries.length>0&&entries.length<=6&&new Set(params.keys()).size===entries.length&&entries.every(([key,text])=>{
      if(key==='sport')return /^[a-z0-9-]{1,64}$/.test(text);
      if(key==='profile')return text==='saved';
      if(key==='style')return /^(social|practice|competitive)$/.test(text);
      if(key==='time')return /^(weekday_evening|weekend|morning|flexible)$/.test(text);
      if(key==='level')return /^(beginner|intermediate|advanced|competitive)$/.test(text);
      if(key==='overlap')return text==='1';
      if(key!=='search'||text.length>6000)return false;
      try{return playerSearchState.safeParse(JSON.parse(text)).success;}catch{return false;}
    }))return '/players?'+params.toString();
  }
  if(typeof value==='string'&&value.length<=500&&value.startsWith('/games/new?')&&!value.includes('#')){
    const params=new URLSearchParams(value.slice(11)),entries=[...params];
    if(entries.length===1&&entries[0][0]==="occurrence"&&/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(entries[0][1]))
      return '/games/new?'+params.toString();
    if (entries.length === 1 && ((entries[0][0] === "copy" && templateGameId.safeParse(entries[0][1]).success)
      || (entries[0][0] === "template" && templateId.safeParse(entries[0][1]).success))) return "/games/new?" + params.toString();
    const area = creationArea.safeParse(Object.fromEntries(entries));
    if (area.success && entries.length > 0 && new Set(params.keys()).size === entries.length) return creationAreaPath(area.data);
    if(entries.length>0&&entries.length<=2&&new Set(params.keys()).size===entries.length&&entries.every(([key,text])=>key==='venue'?/^[a-zA-Z0-9:._-]{1,160}$/.test(text):key==='from_intent'&&/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(text)))return '/games/new?'+params.toString();
  }
  if(typeof value==="string"&&value.length<=16000&&/^\/(account(?:\/edit)?|players\/profile)\?/.test(value)){
    const [path, query, extra] = value.split("?");
    const params = new URLSearchParams(query);
    if (extra === undefined && params.size <= 3 && new Set(params.keys()).size === params.size && [...params].every(([key, next]) => {
      if (key === "from") return next === "players";
      if (key === "section") return /^(identity|sports|area|schedule|privacy)$/.test(next);
      return key === "returnTo" && depth < 2 && !/^\/(?:account|players\/profile|onboarding)/.test(next)
        && parseDestination(next, depth + 1) === next;
    })) return path + "?" + params.toString();
  }
  if(typeof value==="string"&&/^\/account\/edit(?:\?from=players)?$/.exec(value)?.[0]===value)return value;
  if (typeof value === "string" && isPlayerProfilePath(value)) return value;
  if (typeof value === "string" && /^\/my-games#(?:slot-[a-zA-Z0-9-]{1,80}|pair-[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}|action-heading|activity-action)$/.exec(value)?.[0] === value) return value;
  if (typeof value === "string" && value.startsWith("/players?sport=")
    && playerSearchPath(value.slice("/players?sport=".length)) === value) return value;
  if (typeof value === "string") {
    if (/^\/games\/[a-zA-Z0-9-]{1,80}\/join\?from=share$/.exec(value)?.[0] === value) return value;
    if (/^\/games\/[a-zA-Z0-9-]{1,80}\/join\?(?:group=(?:change|reconfirm)|review=1)$/.exec(value)?.[0] === value) return value;
    if (value.startsWith("/intents?") && intentDestination(value) === value) return value;
    const context = /^([^?]+)\?from=([a-z]+)$/.exec(value);
    if (context?.[0] === value) {
      const [, path, source] = context;
      if (gameActionPath.test(path) && /^(explore|activity|inbox|intents)$/.test(source)) return value;
      if (path === "/players/profile" && source === "players") return value;
      if (/^\/players\/chat\/[a-f0-9-]{36}$/i.test(path) && source === "inbox") return value;
    }
  }
  if (typeof value === "string" && value.startsWith("/notifications?")) {
    const query = new URLSearchParams(value.slice("/notifications?".length));
    const entries = [...query.entries()];
    if (entries.length > 0 && entries.length <= 2 && new Set(query.keys()).size === entries.length
      && entries.every(([key, cursor]) => ["game_before", "update_before"].includes(key)
        && /^[1-9]\d{0,18}$/.test(cursor) && BigInt(cursor) <= BigInt("9223372036854775807")))
      return "/notifications?" + query.toString();
  }
  if (value === '/players' || value === '/players/profile' || (typeof value === 'string' && /^\/players\/chat\/[a-f0-9-]{36}$/i.exec(value)?.[0] === value)) return value;
  if (value === "/intents" || value === "/groups" || value === "/moderation" || value === "/account/delete") return value;
  if (typeof value === "string" && /^\/groups\/(?:matches\/)?[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.exec(value)?.[0] === value) return value;
  if (typeof value === "string" && /^\/games\/new\?from_intent=[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i.test(value)) return value;
  if (value === "/admin" || value === "/admin/operations") return value;
  if (value === "/my-games" || value === "/games/new" || value === "/notifications" || value === "/account") return value;
  if (typeof value === "string" && gameActionPath.exec(value)?.[0] === value) return value;
  return "/my-games";
}
