"use server";

import {playerSearchArea} from "./search-input";
import {searchCriteriaSchema} from "../games/search-criteria";
import { playCellBounds, playerResultsTtlMs } from "./play-area";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { allowsAuthMutation, createAuthClient } from "@/modules/auth/server";
import { discoveryCountryCode } from "@/modules/map/country-config";
import { scanRadiiKm } from "@/modules/map/search";
import type { MessageStatus } from "@/modules/chat/contracts";
import { discoveryModes, styles, times, type PlayerCard } from "./types";
import type { RadarState, RadarSnapshot } from "./radar-types";
import {signInDestination} from "@/modules/auth/destination";
import {aaEnabled} from "@/config/aa";
import {parseAssessment,domainFilterSchema,type SportAssessment} from "@/modules/games/sport-domain";
import {availabilitySchema,canonicalAvailability} from "@/modules/games/time-domain";

const slug = z.string().regex(/^[a-z0-9-]{1,80}$/);
const formUuid = z.uuid();

export async function setProfileVisibility(_previous:{status:string;mode:string}|null,form:FormData){
  const mode=z.enum(discoveryModes).safeParse(form.get("mode")),client=await mutationClient();
  if(!mode.success||!client)return {status:"failed",mode:""};
  const result=await client.rpc("sportmap_set_profile_visibility",{mode:mode.data});
  if(result.data!=="saved")return {status:"failed",mode:""};
  revalidatePath("/account");revalidatePath("/players");
  return {status:"saved",mode:mode.data};
}

async function mutationClient() {
  if (!(await allowsAuthMutation())) return null;
  const client = await createAuthClient({ writeCookies: true });
  if (!client) return null;
  const { data } = await client.auth.getUser();
  return data.user ? client : null;
}

export async function saveProfile(form: FormData) {
  const result=await saveProfileDraft(null,form);
  if(result)redirect("/account/edit?error=1");
}

export type ProfileSaveState={fields:string[];code?:"validation"|"invalid_area"|"session"|"network"|"system"|"forbidden"|"invalid"};
export async function saveProfileDraft(_previous:ProfileSaveState|null,form:FormData):Promise<ProfileSaveState|null>{
  if(!await allowsAuthMutation())return {fields:[],code:"forbidden"};
  let client;
  try{
    client=await createAuthClient({writeCookies:true});if(!client)return {fields:[],code:"session"};
    const auth=await client.auth.getUser();
    if(!auth.data.user)return {fields:[],code:auth.error&&(!auth.error.status||auth.error.status>=500)?"network":"session"};
  }catch{return {fields:[],code:"network"};}
  const schema = z.object({
    target_cell: z.string().refine(value => playCellBounds(value) !== null).nullable(),
    target_city: slug, discovery_mode: z.enum(discoveryModes), target_time: z.enum(times), target_style: z.enum(styles),
    sport_ids: z.array(slug).min(1).max(5), area_note: z.string().trim().max(180),
    nickname: z.string().trim().max(32), introduction: z.string().trim().max(180), sport_levels: z.record(slug, slug.nullable()),
    sport_preferences: z.record(slug, z.string().regex(/^[a-z0-9-]{1,32}$/)),
  });
  const selectedSports = form.getAll("sports").filter((value): value is string => typeof value === "string");
  const preferences = selectedSports.flatMap(sport => {
    const value = form.get("preference-" + sport);
    return value ? [[sport, value] as const] : [];
  });
  const input = schema.safeParse({
    target_city: form.get("city"), discovery_mode: form.get("discovery_mode"),
    target_time: form.get("time"), target_style: form.get("style"), sport_ids: form.getAll("sports"), area_note: form.get("address"),
    nickname: form.get("nickname") ?? "", introduction: form.get("bio") ?? "",
    target_cell: form.get("play_cell") || null,
    sport_preferences: Object.fromEntries(preferences),
    sport_levels: Object.fromEntries(selectedSports
      .map((sport) => [sport, form.get("level-" + sport) || null])),
  });
  if (!input.success) return {fields:[...new Set(input.error.issues.map(issue=>["sport_levels","sport_preferences"].includes(String(issue.path[0]))?issue.path.slice(0,2).join("."):String(issue.path[0])))]};
  let aa=false;try{aa=await aaEnabled();}catch{return {fields:[],code:"system"};}
  const sportDomains:Record<string,SportAssessment[]>={};
  if(aa){
    for(const sport of selectedSports){
      const raw=form.get("domains-"+sport);if(typeof raw!=="string"||raw.length>20000)return {fields:[`sport_domains.${sport}`]};
      let values:unknown;try{values=JSON.parse(raw);}catch{return {fields:[`sport_domains.${sport}`]};}
      if(!Array.isArray(values)||values.length>8)return {fields:[`sport_domains.${sport}`]};
      const parsed=values.map(value=>parseAssessment(value,sport,"profile"));
      if(parsed.some(value=>!value))return {fields:[`sport_domains.${sport}`]};
      sportDomains[sport]=parsed as SportAssessment[];
    }
  }
  let availability=null;
  if(aa){try{const raw=JSON.parse(String(form.get("availability")));if(raw!==null){const parsed=availabilitySchema.safeParse(raw);if(!parsed.success)return {fields:["availability"]};availability=canonicalAvailability(parsed.data);}}catch{return {fields:["availability"]};}}
  if(input.data.discovery_mode!=="hidden"&&!input.data.target_cell)return {fields:["target_cell"],code:"validation"};
  let result;
  try{result=aa?await client.rpc("sportmap_save_discovery_profile_v5",{...input.data,sport_domains:sportDomains,availability}):await client.rpc("sportmap_save_discovery_profile_v2", input.data);}catch{return {fields:[],code:"network"};}
  const {data,error}=result;
  if(error?.code==="23514"&&error.message?.includes("selected_play_cell_outside_region"))return {fields:["target_cell","target_city"],code:"invalid_area"};
  if(error){console.error("Profile save failed",{code:/^[A-Z0-9]{3,8}$/.test(error.code??"")?error.code:"rpc_error"});return {fields:[],code:error.code==="PGRST301"?"session":error.code?.startsWith("08")?"network":"system"};}
  if(data==="invalid_area")return {fields:["target_cell","target_city"],code:"invalid_area"};
  if (data !== "saved") return {fields:[],code:data==="forbidden"?"forbidden":data==="invalid"?"invalid":"system"};
  revalidatePath("/", "layout");
  revalidatePath("/players");
  revalidatePath("/account");
  const destination=signInDestination(form.get("returnTo"));
  const rawDestination=form.get("returnTo");
  const savedTo=new URL(typeof rawDestination==="string"&&destination===rawDestination&&destination!=="/account"&&!destination.startsWith("/account/edit")?destination:"/account","https://sportmap.invalid");
  savedTo.searchParams.set("profile","saved");
  redirect(savedTo.pathname+savedTo.search+savedTo.hash);
}

export type FindResult = { status: "ok"; players: PlayerCard[]; expiresAt: number;sport?:string } | { status: "failed" | "limited" | "region_unavailable" };
export async function findPlayers(_previous: FindResult | null, form: FormData): Promise<FindResult> {
  const client = await mutationClient().catch(()=>null);
  if (!client) return { status: "failed" };
  // Keep the previous radius-only form usable during an app/DB flag rollback.
  // Administrative searches always use v5; never approximate them by a radius.
  if(!form.has("search_area"))return findLegacyPlayers(client,form);
  const sport = slug.safeParse(form.get("sport"));
  let area,criteria;
  if(String(form.get("search_area")).length>1000||String(form.get("criteria")).length>6000)return {status:"failed"};
  try{area=playerSearchArea.safeParse(JSON.parse(String(form.get("search_area"))));criteria=form.get("criteria")?searchCriteriaSchema.safeParse(JSON.parse(String(form.get("criteria")))):null;}catch{return {status:"failed"};}
  const filters = z.object({ level: slug.nullable(), time: z.enum(times).nullable(), style: z.enum(styles).nullable() }).safeParse({
    level: form.get("level") || null, time: form.get("time") || null, style: form.get("style") || null,
  });
  if(!sport.success||!area.success||criteria&&!criteria.success||criteria?.success&&criteria.data.sportId!==sport.data||!filters.success)return {status:"failed"};
  let aa=false;try{aa=await aaEnabled();}catch{return {status:"failed"};}
  if(!aa)return {status:"failed"};
  let result;try{result = await client.rpc("sportmap_find_players_v5", {
    country: discoveryCountryCode(), target_sport: sport.data, search_area:area.data,
    target_level: filters.data.level, target_time: filters.data.time, target_style: filters.data.style,
    criteria:criteria?.success?criteria.data:null,include_avatar:process.env.SPORTMAP_FINDER_AVATAR_ENABLED==="true",overlap_only:form.get("overlap_only")==="on",
  });}catch{return {status:"failed"};}
  const {data,error}=result;
  if(error){console.error("Player search failed",{code:/^[A-Z0-9]{3,8}$/.test(error.code??"")?error.code:"rpc_error"});return {status:"failed"};}
  if (data?.status === "ok" && Number.isFinite(data.expiresAt)) return { status: "ok",sport:sport.data, players: data.players as PlayerCard[], expiresAt: Math.min(data.expiresAt, Date.now() + playerResultsTtlMs) };
  return { status: data?.status === "region_unavailable"?"region_unavailable":data?.status === "limited" ? "limited" : "failed" };
}

async function findLegacyPlayers(client:NonNullable<Awaited<ReturnType<typeof mutationClient>>>,form:FormData):Promise<FindResult>{
  const sport=slug.safeParse(form.get("sport")),radius=scanRadiiKm.find(value=>String(value)===form.get("radius")),cell=form.get("search_cell");
  const filters=z.object({level:slug.nullable(),time:z.enum(times).nullable(),style:z.enum(styles).nullable()}).safeParse({level:form.get("level")||null,time:form.get("time")||null,style:form.get("style")||null});
  if(!sport.success||!radius||typeof cell!=="string"||!playCellBounds(cell)||!filters.success)return {status:"failed"};
  let aa=false;try{aa=await aaEnabled();}catch{return {status:"failed"};}let domain=null;
  if(aa&&form.get("domain_filter")){
    try{const parsed=domainFilterSchema.safeParse(JSON.parse(String(form.get("domain_filter"))));if(!parsed.success||parsed.data.assessment.sportId!==sport.data||filters.data.level)return {status:"failed"};domain=parsed.data;}catch{return {status:"failed"};}
  }
  try{
    const {data,error}=await client.rpc(aa?"sportmap_find_players_v4":process.env.SPORTMAP_FINDER_AVATAR_ENABLED==="true"?"sportmap_find_players_with_avatars":"sportmap_find_players_in_area_v2",{
      country:discoveryCountryCode(),target_sport:sport.data,search_cell:cell,radius_km:radius,target_level:filters.data.level,target_time:filters.data.time,target_style:filters.data.style,
      ...(aa?{domain_filter:domain,include_avatar:process.env.SPORTMAP_FINDER_AVATAR_ENABLED==="true",overlap_only:form.get("overlap_only")==="on"}:{}),
    });
    if(!error&&data?.status==="ok"&&Number.isFinite(data.expiresAt))return {status:"ok",sport:sport.data,players:data.players as PlayerCard[],expiresAt:Math.min(data.expiresAt,Date.now()+playerResultsTtlMs)};
    return {status:data?.status==="limited"?"limited":"failed"};
  }catch{return {status:"failed"};}
}

export async function invitePlayer(_previous: string | null, form: FormData): Promise<"sent" | "existing" | "limited" | "failed"> {
  const client = await mutationClient();
  const id = formUuid.safeParse(form.get("id"));
  const sport = slug.safeParse(form.get("sport"));
  if (!client || !id.success || !sport.success) return "failed";
  const { data } = await client.rpc("sportmap_invite_player", { target_profile: id.data, target_sport: sport.data });
  if (data === "sent") revalidatePath("/players");
  return data === "sent" || data === "existing" || data === "limited" ? data : "failed";
}

export async function answerInvite(form: FormData) {
  const client = await mutationClient();
  const id = formUuid.safeParse(form.get("id"));
  const answer = z.enum(["accepted", "declined", "withdrawn", "blocked"]).safeParse(form.get("answer"));
  if (!client || !id.success || !answer.success || (answer.data === "blocked" && form.get("confirm") !== "on")) redirect("/players?error=1");
  const { data } = await client.rpc("sportmap_answer_player_invite", { target_invite: id.data, answer: answer.data });
  revalidatePath("/players");
  revalidatePath("/notifications");
  if (form.get("returnToChat") === "on") {
    revalidatePath("/players/chat/" + id.data);
    redirect(data === "saved" ? answer.data === "accepted" ? "/players/chat/" + id.data : "/notifications"
      : "/players/chat/" + id.data + "?error=1");
  }
  redirect(data === "saved" ? "/players" : "/players?error=1");
}

export async function sendMessage(_previous: MessageStatus | null, form: FormData): Promise<MessageStatus> {
  const client = await mutationClient();
  const id = formUuid.safeParse(form.get("id"));
  const message = z.string().trim().min(1).max(500).safeParse(form.get("message"));
  const requestId = formUuid.safeParse(form.get("requestId"));
  if (!client || !id.success || !message.success || !requestId.success) return "failed";
  const { data } = await client.rpc("sportmap_send_player_message", {
    target_invite: id.data, message_text: message.data, client_request_id: requestId.data,
  });
  if (data === "saved") { revalidatePath("/players/chat/" + id.data); revalidatePath("/notifications"); }
  return data === "saved" || data === "limited" ? data : "failed";
}

export async function updateReadyRadar(previous: RadarState, form: FormData): Promise<RadarState> {
  const failed = { snapshot: previous.snapshot, outcome: { status: "failed" } } as const;
  const client = await mutationClient();
  const operation = z.enum(["start", "stop", "scan"]).safeParse(form.get("operation"));
  const sport = slug.safeParse(form.get("sport"));
  if (!client || !operation.success || (operation.data === "start" && !sport.success)) return failed;
  const country = discoveryCountryCode();
  if (operation.data === "scan") {
    const { data } = await client.rpc("sportmap_scan_ready_radar", { country });
    if (data?.status === "ok" && Number.isFinite(data.expiresAt)) {
      return { snapshot: previous.snapshot, outcome: { status: "scan", hasGroup: data.hasGroup === true, expiresAt: data.expiresAt } };
    }
    return { snapshot: previous.snapshot, outcome: { status: data?.status === "limited" ? "scanLimited" : "failed" } };
  }

  const { data } = await client.rpc("sportmap_set_ready_radar", {
    country, target_sport: operation.data === "start" ? sport.data : null,
  });
  if (data !== "saved" && data !== "limited") return failed;
  const snapshot = await client.rpc("sportmap_my_ready_radar", { country });
  if (snapshot.error) return failed;
  return { snapshot: snapshot.data as RadarSnapshot | null, outcome: { status: "updated" } };
}
