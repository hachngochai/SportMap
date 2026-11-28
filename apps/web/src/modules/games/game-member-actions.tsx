import Link from "next/link";
import { CalendarDays, CheckCircle2, Compass, Flag, ImagePlus, MessageCircle, Repeat, Swords, Trophy, UserPlus } from "lucide-react";
import { MascotCelebration } from "@/modules/ui/mascot-celebration";
import { PlayerMiniAvatar } from "@/modules/media/profile-avatar";
import { redesignVi } from "@/i18n/redesign-vi";
import { z } from "zod";
import {createAuthClient,getSessionUser} from "@/modules/auth/server";
import {authConfig} from "@/modules/auth/config";
import {loadPublicCover,publicCoverPath,type PublicGame} from "./public-game";
import {GameCover} from "./game-cover";
import {ReportForm} from "@/modules/trust/report-form";
import {journeyMarker} from "./pilot-journeys";
import {PilotGameView} from "./pilot-game-view";
import {gameNavigationSource,withNavigationSource} from "@/app/navigation";
import {RefreshButton} from "@/modules/ui/refresh-button";
import {uxV4Vi as v4} from "@/i18n/ux-v4-vi";
import {productVi} from "@/i18n/product-vi";
import {vi} from "@/i18n/vi";
import {participationVi} from "@/i18n/participation-vi";
import {chatVi} from "@/i18n/chat-vi";
import {directChatVi} from "@/i18n/direct-chat-vi";
import {sessionLocationsEnabled,sessionLocationSchemaConfigured} from "@/config/session-locations";
import {guestSeatVi} from "@/i18n/guest-seats-vi";
import {gameCoverVi} from "@/i18n/game-cover-vi";
import {footballLineupVi} from "@/i18n/football-lineup-vi";
import {courtRotationVi} from "@/i18n/court-rotation-vi";
import {billiardsV5Vi} from "@/i18n/billiards-v5-vi";
import {sessionCapacityVi} from "@/i18n/session-capacity-vi";
import {outdoorRouteVi} from "@/i18n/outdoor-route-vi";
import {swimmingV5Vi} from "@/i18n/swimming-v5-vi";
import {activityDeparture} from "./activity-departure";
import {pickleballAllowsGuests} from "./pickleball/plan";
import {aaEnabled} from "@/config/aa";
import {sessionTemplateVi} from "@/i18n/session-template-vi";
import {SessionTemplateForm} from "./session-template-form";
import {slotAnchor} from "@/modules/notifications/offer-targets";
type Query={created?:string;from?:string|string[];journey?:string|string[]};
type GameViewContext={isHost:boolean;canChat:boolean;chatEnabled:boolean;canReport:boolean;mySlot?:unknown;organizer:{status:"visible"|"private"|"missing";name?:string;href?:string;avatar?:string;has_avatar?:boolean};cover?:{visible:boolean;report_key?:string|null}|null};
const activeSlot = z.enum(["pending", "confirmed", "waitlisted", "offered", "needs_reconfirmation", "schedule_changed"]);
export async function GameMemberActions({game,gameId,query}:{game:PublicGame;gameId:string;query:Query}){
 const showGuidance=game.state==="open"||game.state==="full",coverEnabled=process.env.SPORTMAP_GAME_COVER_ENABLED==="true"&&showGuidance;
 const [user,publicCover,hasSessionLocations,aa]=await Promise.all([
  getSessionUser(),coverEnabled?loadPublicCover(gameId):null,sessionLocationsEnabled(),aaEnabled(),
 ]);
 const client=user?await createAuthClient():null;
 const loadViewContext=async()=>{
  if(!client)return null;
  const input={target_game:gameId,include_cover:coverEnabled};
  if(sessionLocationSchemaConfigured()){
   const response=await client.rpc("sportmap_game_view_context_v5",input);
   if(response.error?.code!=="PGRST202")return response;
  }
  return client.rpc("sportmap_game_view_context",input);
 };
 const lineupAccess=async()=>{
  if(!client||!(showGuidance||game.state==="closed")||game.sport_id!=="football"||!game.facts?.capacity||!hasSessionLocations)return null;
  return client.rpc("sportmap_football_lineup_access",{target_game:gameId});
 };
 const rotationAccess=async()=>{
  if(!client||!(game.brief.badminton||game.brief.pickleball||game.brief.tennis||game.brief.basketball?.rotation||game.brief.billiards?.program==="rotation")
   ||game.state==="cancelled"||!hasSessionLocations)return null;
  return client.rpc("sportmap_court_rotation_access",{target_game:gameId});
 };
 const hasStarted=Date.parse(game.starts_at)<=Date.now()&&game.state!=="cancelled";
 const [result,lineup,rotation,billiardsResult,departure]=await Promise.all([
  loadViewContext(),
  lineupAccess(), rotationAccess(),
  client&&game.brief.billiards?.program==="duel"&&hasStarted
   ? client.rpc("sportmap_billiards_duel_result",{target_game:gameId}):null,
  client&&(game.brief.running||game.brief.cycling||game.brief.swimming)&&hasStarted&&hasSessionLocations
   ? client.rpc("sportmap_activity_departures",{target_game:gameId}):null,
 ]);
 if(user&&(!result?.data||result.error))return <section data-game-actions aria-busy="false" className="mt-5"><p role="status">{v4.organizerUnavailable}</p><RefreshButton/></section>;
 const context=result?.data as GameViewContext|null,organizer=context?.organizer??{status:game.facts?.has_host?"private":"missing"},isHost=context?.isHost??false;
 const outdoor=departure?.data?activityDeparture.parse(departure.data):null;
 const useSessionLocations=isHost&&hasSessionLocations;
 const canManageGuests=useSessionLocations&&showGuidance&&game.brief.billiards?.program!=="duel";
 const canReuse=useSessionLocations&&aa;
 const canRequest=authConfig()!==null&&game.accepts_requests;
 const mySlot=!isHost&&showGuidance?activeSlot.safeParse(context?.mySlot).data:undefined;
 const hasCurrentSlot=mySlot!==undefined&&mySlot!=="schedule_changed";
 const slotCopy=participationVi.slots;
 const mySlotLabel=mySlot==="needs_reconfirmation"?slotCopy.reconfirm:mySlot==="offered"?slotCopy.claim:slotCopy.myGames;
 const marker=showGuidance?journeyMarker(gameId,query.from,query.journey):undefined;
 const path=`/games/${gameId}/join`,href=marker==="share"?path+"?from=share":marker&&user?path+"?journey="+encodeURIComponent(marker):withNavigationSource(path,gameNavigationSource(query.from));
 const cover=context?.cover,coverUrl=cover?.visible?`/api/games/${encodeURIComponent(gameId)}/cover`+(cover.report_key?"?version="+encodeURIComponent(cover.report_key):""):publicCover?publicCoverPath(gameId,publicCover):undefined;
 return <section data-game-actions aria-busy="false" className="mt-5 border-t border-slate-200 pt-4">
  {user&&!isHost&&marker&&<PilotGameView game={gameId} marker={marker}/>}
  {isHost&&query.created==="1"&&(
    <div role="status" className="sm-created-banner my-3">
      <MascotCelebration/>
      <div className="flex items-start gap-2.5">
        <CheckCircle2 size={20} aria-hidden="true" className="mt-0.5 shrink-0 text-emerald-700"/>
        <div className="min-w-0 flex-1">
          <p className="text-sm font-bold text-slate-950">{productVi.created}</p>
          <div className="mt-3 flex flex-wrap gap-2">
            <Link prefetch={false} href="/" className="sm-btn-primary">
              <Compass size={16} aria-hidden="true"/>{redesignVi.create.backToExplore}
            </Link>
            <Link prefetch={false} href="/my-games" className="sm-btn-soft">
              <CalendarDays size={16} aria-hidden="true"/>{redesignVi.create.myActivity}
            </Link>
            {coverEnabled && (
              <Link prefetch={false} href={`/games/${gameId}/cover`} className="sm-btn-secondary">
                <ImagePlus size={16} aria-hidden="true"/>{redesignVi.create.addCover}
              </Link>
            )}
          </div>
        </div>
      </div>
    </div>
  )}
  {coverEnabled&&<GameCover imageUrl={coverUrl}>{context?.canReport&&!isHost&&(cover?.report_key??publicCover)&&<ReportForm kind="game_cover" id={(cover?.report_key??publicCover)!}/>}</GameCover>}
  <h2 className="text-sm font-bold">{v4.organizer}</h2>
  {organizer.status==="visible"&&organizer.href?<Link prefetch={false} className="mt-2 inline-flex min-h-11 items-center gap-3 font-semibold underline" href={organizer.href}>
    <PlayerMiniAvatar
      src={organizer.avatar && process.env.SPORTMAP_AVATAR_ENABLED==="true" && process.env.SPORTMAP_FINDER_AVATAR_ENABLED==="true" ? organizer.avatar : undefined}
      name={organizer.name}
      size={40}
    />
    {organizer.name}{isHost?` · ${v4.organizerOwn}`:""}
   </Link>:<p className="mt-2 text-sm text-slate-600">{organizer.status==="missing"?v4.organizerMissing:v4.organizerPrivate}</p>}
  {game.state==="open"&&!canRequest&&<p className="mt-2 text-sm">{game.accepts_requests?vi.registrationDisabled:vi.noOrganizer}</p>}
  {mySlot&&<p className="mt-3 text-sm font-semibold">{mySlot==="schedule_changed"?slotCopy.reapplyAfterRevision:slotCopy.messages[mySlot]}</p>}
  <div className="mt-3 flex flex-wrap gap-2">
  {hasCurrentSlot?<Link prefetch={false} className="primary-button" href={"/my-games#"+slotAnchor(gameId)}>{mySlotLabel}</Link>
    :showGuidance&&canRequest&&!isHost&&<Link prefetch={false} className="primary-button" href={href}>{game.state==="full"?slotCopy.joinWaitlist:vi.requestSlotLink}</Link>}
  {context?.canChat&&<Link prefetch={false} className="filter-button" href={`/games/${gameId}/chat`}><MessageCircle size={15} aria-hidden="true"/>{chatVi.title}</Link>}
  {!isHost&&canRequest&&showGuidance&&context?.chatEnabled&&<Link prefetch={false} className="filter-button" href={`/games/${gameId}/contact`}><MessageCircle size={15} aria-hidden="true"/>{directChatVi.contactHost}</Link>}
  </div>
  {(canManageGuests||lineup?.data===true||rotation?.data===true||billiardsResult?.data||(outdoor&&(outdoor.canReport||outdoor.reported||outdoor.reports.length>0))||(coverEnabled&&isHost))&&(
    <div className="sm-host-tools">
      <p className="text-xs font-bold uppercase tracking-wide text-emerald-900">{isHost ? redesignVi.matchDay.hostTools : redesignVi.matchDay.memberTools}</p>
      <div className="flex flex-wrap gap-2">
        {canManageGuests&&<Link prefetch={false} className="primary-button" href={`/games/${gameId}/guests`}><UserPlus size={15} aria-hidden="true"/>{pickleballAllowsGuests(game.brief.pickleball)?guestSeatVi.manage:sessionCapacityVi.heading}</Link>}
        {lineup?.data===true&&<Link prefetch={false} className="filter-button" href={`/games/${gameId}/lineup`}><Swords size={15} aria-hidden="true"/>{footballLineupVi.title}</Link>}
        {rotation?.data===true&&<Link prefetch={false} className="filter-button" href={`/games/${gameId}/court-turns`}><Repeat size={15} aria-hidden="true"/>{game.brief.billiards?billiardsV5Vi.tableTurns:courtRotationVi.rotation}</Link>}
        {billiardsResult?.data&&<Link prefetch={false} className="filter-button" href={"/games/"+gameId+"/result"}><Trophy size={15} aria-hidden="true"/>{isHost?billiardsV5Vi.result.optional:billiardsV5Vi.result.title}</Link>}
        {outdoor&&(outdoor.canReport||outdoor.reported||outdoor.reports.length>0)&&<Link prefetch={false} className="filter-button" href={`/games/${gameId}/attendance`}><Flag size={15} aria-hidden="true"/>{outdoor.reported||isHost?outdoorRouteVi.departureReport.heading:outdoorRouteVi.departureReport.action}</Link>}
        {coverEnabled&&isHost&&<Link prefetch={false} className="filter-button" href={`/games/${gameId}/cover`}><ImagePlus size={15} aria-hidden="true"/>{gameCoverVi.manage}</Link>}
      </div>
    </div>
  )}
  {billiardsResult?.error&&<p role="status" className="mt-2 w-full text-sm">{billiardsV5Vi.result.unavailable}</p>}
  {rotation?.error&&<p role="status" className="mt-2 w-full text-sm">{courtRotationVi.rotationErrors.unavailable}</p>}
  {lineup?.error&&<p role="status" className="mt-2 w-full text-sm">{footballLineupVi.messages.unavailable}</p>}
  {canReuse&&<details className="mt-2 text-sm">
    <summary className="min-h-11 cursor-pointer py-2 font-semibold">{sessionTemplateVi.library}</summary>
    <div className="flex flex-wrap items-start gap-2">
      <Link prefetch={false} className="sm-action-link" href={"/games/new?copy="+encodeURIComponent(gameId)}>{sessionTemplateVi.copy}</Link>
      <SessionTemplateForm id={gameId} operation="save" />
    </div>
  </details>}
  {game.brief.swimming&&<Link href="/swimming/guide" prefetch={false} className="sm-action-link mt-2">{swimmingV5Vi.guide.title}</Link>}
  {context?.canReport&&<ReportForm kind="game" id={gameId}/>}
 </section>;
}
