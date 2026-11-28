import {PageContainer,PageHeader} from "@/modules/ui/page";
import { SectionTabs } from "@/modules/ui/section-tabs";
import { EmptyState, ExploreEmptyAction } from "@/modules/ui/empty-state";
import { RefreshButton } from "@/modules/ui/refresh-button";
import { ListCard } from "@/modules/ui/list-card";
import { uiVi } from "@/i18n/ui-vi";
import { WaitlistPosition } from "@/modules/games/waitlist-position";
import { OfferClock, OfferCountdown } from "@/modules/games/offer-countdown";
import {positionVi} from "@/i18n/position-vi";
import Link from "next/link";
import { z } from "zod";
import {connection} from "next/server";
import {notFound,redirect} from "next/navigation";
import {productVi as ux} from "@/i18n/product-vi";
import {participationVi as text} from "@/i18n/participation-vi";
import {vi} from "@/i18n/vi";
import {chatVi} from "@/i18n/chat-vi";
import {billiardsV5Vi} from "@/i18n/billiards-v5-vi";
import {activityGroupsVi} from "@/i18n/activity-groups-vi";
import {hostActivityGroups,myActivityGroups} from "@/modules/games/activity-groups";
import {hostedCyclingEntries} from "@/modules/games/cycling/entry";
import {cyclingV5Vi} from "@/i18n/cycling-v5-vi";
import {myGamesFeatures} from "@/config/features";
import {createAuthClient,getSessionUser} from "@/modules/auth/server";
import {PairRequests,type PairRequest} from "@/modules/games/pair-requests";
import {pickleballPairReviews} from "@/modules/games/pickleball/ratings";
import {sessionLocationsEnabled} from "@/config/session-locations";
import {loadSlots} from "@/modules/games/slot-service";
import {dashboardGroups} from "@/modules/games/dashboard-groups";
import {SlotForm} from "@/modules/games/slot-form";
import {CancelForm} from "@/modules/games/cancel-form";
import {WaitlistRefresh} from "@/modules/games/waitlist-refresh";
import {withNavigationSource} from "@/app/navigation";
import {slotAnchor} from "@/modules/notifications/offer-targets";
import {gameHandoverVi} from "@/i18n/game-handover-vi";
import {sessionTemplateVi} from "@/i18n/session-template-vi";
import {LiveRouteRefresh} from "@/modules/live/provider";
import { BellRing, CalendarCheck, ClipboardList, Clock, Crown, ExternalLink, History, MessageCircle } from "lucide-react";
import {AccordionCard} from "@/modules/ui/accordion-card";
type LoadedSlots = NonNullable<Awaited<ReturnType<typeof loadSlots>>>;
type MyGamesSnapshot = {
  mine: LoadedSlots["mine"];
  hosted: LoadedSlots["hosted"];
  games: LoadedSlots["games"];
  offers: { game_id: string; expires_at: string; time_zone: string }[];
  positions: LoadedSlots["positions"];
  pairs: PairRequest[];
  ratingReviews: unknown;
  billiardsReconfirmations: unknown;
  activityGroups: unknown;
  hostActivityGroups: unknown;
  hostCyclingEntries: unknown;
};
const timeFormatters = new Map<string, Intl.DateTimeFormat>();
const time=(date:string,zone:string)=>{
  let format = timeFormatters.get(zone);
  if (!format) {
    format = new Intl.DateTimeFormat("vi-VN",{dateStyle:"medium",timeStyle:"short",timeZone:zone});
    timeFormatters.set(zone, format);
  }
  return format.format(new Date(date));
};
export default async function MyGamesPage(){
 await connection();
 const client=await createAuthClient();if(!client)notFound();
 const [user,features,hasSessionPlans]=await Promise.all([getSessionUser(),myGamesFeatures(),sessionLocationsEnabled()]);
 if(!user)redirect("/login?next=%2Fmy-games");
 const snapshot = await client.rpc<MyGamesSnapshot | null>("sportmap_my_games_snapshot", {
  include_core: features.hasCore,
  include_session_plans: hasSessionPlans,
 });
 let data: LoadedSlots | null = null;
 let pairRows: PairRequest[] = [];
 let pairsError = false;
 let ratingReview: { data: unknown; error: unknown } | null = null;
 let billiardsReview: { data: unknown; error: unknown } | null = null;
 let groupReview: { data: unknown; error: unknown } | null = null;
 let hostGroups: { data: unknown; error: unknown } | null = null;
 let hostRides: { data: unknown; error: unknown } | null = null;
 const now=Date.now();
 if (!snapshot.error && snapshot.data) {
  const s = snapshot.data;
  data = {
   mine: s.mine ?? [],
   hosted: s.hosted ?? [],
   games: s.games ?? [],
   positions: s.positions ?? [],
   offers: new Map((s.offers ?? []).map((offer) => [offer.game_id, offer])),
  };
  pairRows = features.hasCore ? (s.pairs ?? []) : [];
  ratingReview = s.ratingReviews !== null && s.ratingReviews !== undefined ? { data: s.ratingReviews, error: null } : null;
  billiardsReview = s.billiardsReconfirmations !== null && s.billiardsReconfirmations !== undefined ? { data: s.billiardsReconfirmations, error: null } : null;
  groupReview = s.activityGroups !== null && s.activityGroups !== undefined ? { data: s.activityGroups, error: null } : null;
  hostGroups = s.hostActivityGroups !== null && s.hostActivityGroups !== undefined ? { data: s.hostActivityGroups, error: null } : null;
  hostRides = s.hostCyclingEntries !== null && s.hostCyclingEntries !== undefined ? { data: s.hostCyclingEntries, error: null } : null;
 } else if (snapshot.error?.code === "PGRST202") {
  const [loaded, pairs] = await Promise.all([
   loadSlots(client),
   features.hasCore ? client.rpc(hasSessionPlans?"sportmap_my_game_pairs_v3":"sportmap_my_game_pairs_v2") : null,
  ]);
  data = loaded;
  pairsError = Boolean(pairs?.error);
  pairRows = (pairs?.data ?? []) as PairRequest[];
  if (data) {
   const queue = data.hosted.filter(r => r.status === "pending");
   const futureHosts = data.games.filter(g => Date.parse(g.starts_at) > now && g.state !== "cancelled");
   const pairAction = pairRows.filter(row => row.role === "host" && row.status === "pending" || row.role === "partner" && row.status === "invited" || row.role !== "host" && row.status === "offered" && !row.confirmed_offer);
   [ratingReview, billiardsReview, groupReview, hostGroups, hostRides] = await Promise.all([
    pairAction.some(row=>row.role==="host")&&hasSessionPlans?client.rpc("sportmap_pickleball_pair_reviews"):null,
    hasSessionPlans&&data.mine.some(row=>row.status==="needs_reconfirmation")?client.rpc("sportmap_my_billiards_reconfirmations"):null,
    hasSessionPlans&&data.mine.some(row=>["pending","confirmed","offered","waitlisted","needs_reconfirmation"].includes(row.status))
      ?client.rpc("sportmap_my_activity_groups"):null,
    hasSessionPlans&&queue.length>0?client.rpc("sportmap_host_activity_groups"):null,
    hasSessionPlans&&futureHosts.length>0?client.rpc("sportmap_host_cycling_entries"):null,
   ]);
  }
 }
 if(!data)return <PageContainer><h1>{ux.myGames}</h1><p role="alert">{text.slots.messages.error}</p></PageContainer>;
 const groups=dashboardGroups(data.mine,now),queue=data.hosted.filter(r=>r.status==="pending");
 const futureHosts=data.games.filter(g=>Date.parse(g.starts_at)>now&&g.state!=="cancelled");
 const pastHosts=data.games.filter(g=>!futureHosts.includes(g));
 const activeFixedPairs=pairRows.filter(row=>row.status==="approved");
 const pairAction=pairRows.filter(row => row.role === "host" && row.status === "pending" || row.role === "partner" && row.status === "invited" || row.role !== "host" && row.status === "offered" && !row.confirmed_offer);
 if(billiardsReview?.error)throw new Error("Unable to load billiards reconfirmations.");
 if(groupReview?.error||hostGroups?.error||hostRides?.error)throw new Error("Unable to load activity applications.");
 const billiardsReconfirmations=new Set(billiardsReview?z.array(z.string()).parse(billiardsReview.data):[]);
 const activeGroups=new Map((groupReview?myActivityGroups.parse(groupReview.data):[]).map(row=>[row.gameId,row]));
 const queueGroups=new Map((hostGroups?hostActivityGroups.parse(hostGroups.data):[]).map(row=>[row.gameId+":"+row.playerId,row.label]));
 const hostedRides=hostRides?hostedCyclingEntries.parse(hostRides.data):[];
 const queueRides=new Map(hostedRides.map(row=>[row.gameId+":"+row.playerId,row]));
 const rideReviews=hostedRides.filter(row=>row.review==="requested");
 const parsedReviews=ratingReview&&!ratingReview.error ? pickleballPairReviews.safeParse(ratingReview.data) : null;
 const reviews=parsedReviews?.success ? new Map(parsedReviews.data.map(row => [row.pair_id,row.decision])) : undefined;
 const pairUpcoming=pairRows.filter(row => row.role !== "host" && !pairAction.includes(row));
 const pairHosting=pairRows.filter(row => row.role === "host" && !pairAction.includes(row));
 const actionCount=groups.action.length+queue.length+pairAction.length+rideReviews.length;
 const pendingRefresh=data.mine.some(r=>["waitlisted","offered"].includes(r.status)) || pairRows.some(row => ["queued", "offered"].includes(row.status));
 function card(row:(typeof groups.upcoming)[number]){
  const offer=data!.offers.get(row.game_id);
  const activityGroup=activeGroups.get(row.game_id);
  return <ListCard as="li" key={row.game_id} id={slotAnchor(row.game_id)} title={row.title} className="scroll-mt-4"><p className="mt-1 flex items-center gap-1.5 text-sm text-slate-600"><Clock size={14} aria-hidden="true" className="shrink-0 text-emerald-700"/><span>{row.venue&&row.venue+" · "}{time(row.starts_at,row.time_zone)}</span></p>
   <p className="mt-2 text-sm font-semibold">{text.slots.messages[row.status]}</p>
   {row.status==="waitlisted"&&<WaitlistPosition row={data!.positions.find(position=>position.game_id===row.game_id&&!position.pair_id)} />}
   {row.status==="waitlisted"&&activityGroup?.grouped&&!activityGroup.groupAvailable&&<p className="mt-1 text-sm">{activityGroupsVi.waitingForGroup}</p>}
   {row.status==="pending"&&<p className="mt-1 text-sm text-slate-600">{ux.pendingHelp}</p>}
   {row.status==="offered"&&offer&&<><p className="mt-2 text-sm font-semibold text-amber-800">{text.slots.claimBefore(time(offer.expires_at,offer.time_zone))}</p><OfferCountdown expiresAt={offer.expires_at}><SlotForm gameId={row.game_id} revision={row.schedule_revision} action="claim"/></OfferCountdown></>}
   {row.status==="needs_reconfirmation"&&row.reconfirm_by&&<>
    <p className="mt-2 text-sm font-semibold text-amber-800">{text.slots.claimBefore(time(row.reconfirm_by,row.time_zone))}</p>
    {billiardsReconfirmations.has(row.game_id)?<Link prefetch={false} className="primary-button mt-2" href={"/games/"+row.game_id+"/join?review=1"}>
      {billiardsV5Vi.reviewTerms}
    </Link>:activityGroup?<Link prefetch={false} className="primary-button mt-2" href={"/games/"+row.game_id+"/join?group=reconfirm"}>
      {activityGroup.grouped ? activityGroupsVi.review : activityGroupsVi.reviewChanges}
    </Link>:<SlotForm gameId={row.game_id} revision={row.schedule_revision} action="reconfirm"/>}
   </>}
   <div className="mt-3 flex flex-wrap items-center gap-3"><Link className="sm-action-link" prefetch={false} href={withNavigationSource("/games/"+row.game_id,"activity")}><ExternalLink size={15} aria-hidden="true"/>{vi.openGame}</Link>
    {activityGroup?.grouped&&activityGroup.current&&row.status!=="needs_reconfirmation"&&<Link prefetch={false} className="sm-action-link"
      href={"/games/"+row.game_id+"/join?group=change"}>{activityGroupsVi.change}</Link>}
    {features.hasCore&&row.status==="confirmed"&&Date.parse(row.starts_at)<=now&&<Link className="sm-action-link" prefetch={false} href={"/games/"+row.game_id+"/attendance"}>{ux.attendance}</Link>}
    {features.hasChat&&row.status==="confirmed"&&<Link className="sm-action-link" prefetch={false} href={withNavigationSource("/games/"+row.game_id+"/chat","activity")}><MessageCircle size={15} aria-hidden="true"/>{chatVi.title}</Link>}
    {Date.parse(row.starts_at)>now&&["pending","confirmed","waitlisted","offered","needs_reconfirmation"].includes(row.status)
      &&!activeFixedPairs.some(pair=>pair.game_id===row.game_id)
      &&<SlotForm gameId={row.game_id} revision={row.schedule_revision} action="withdraw"/>}
   </div>
  </ListCard>;
 }
 function hostCard(g:(typeof futureHosts)[number]){
  return <ListCard as="li" key={g.game_id} title={g.title}><p className="mt-1 text-sm">{time(g.starts_at,g.time_zone)} · {text.lifecycle.states[g.state]}</p>
   {data!.hosted.some(r=>r.game_id===g.game_id&&r.status==="confirmed")&&<details className="mt-3"><summary className="text-sm font-semibold">{text.slots.messages.confirmed}</summary><ul className="mt-2 grid gap-2">{data!.hosted.filter(r=>r.game_id===g.game_id&&r.status==="confirmed").map((r,index)=><li key={r.player_id} className="text-sm">{ux.anonymousPlayer(index+1)}{r.recruitment_position && " · "+positionVi.labels[r.recruitment_position]} · {text.slots.messages.confirmed}</li>)}</ul></details>}
   <div className="mt-3 flex flex-wrap items-center gap-3">{g.is_public&&<Link className="sm-action-link" prefetch={false} href={withNavigationSource("/games/"+g.game_id,"activity")}>{vi.openGame}</Link>}
    {g.can_edit&&<Link className="sm-action-link" prefetch={false} href={"/games/"+g.game_id+"/edit"}>{text.schedule.heading}</Link>}
    {hasSessionPlans&&g.is_public&&["open","full","closed"].includes(g.state)&&<Link className="sm-action-link min-h-11" prefetch={false}
      href={"/games/"+g.game_id+"/handover"}>{gameHandoverVi.heading}</Link>}
    {features.hasChat&&g.is_public&&<Link className="sm-action-link" prefetch={false} href={withNavigationSource("/games/"+g.game_id+"/chat","activity")}>{chatVi.title}</Link>}
    {features.hasCore&&g.is_public&&g.state==="started"&&<Link className="sm-action-link" prefetch={false} href={"/games/"+g.game_id+"/attendance"}>{ux.attendance}</Link>}
    {["open","full","closed"].includes(g.state)&&<CancelForm gameId={g.game_id}/>}
   </div>
  </ListCard>;
 }
 return <OfferClock serverNow={now}><PageContainer>
  <PageHeader title={ux.myGames} action={hasSessionPlans&&<Link prefetch={false} className="sm-btn-soft" href="/games/templates">
    <ClipboardList size={17} aria-hidden="true"/>{sessionTemplateVi.library}
  </Link>}/>
  {pendingRefresh&&<WaitlistRefresh/>}
  <LiveRouteRefresh/>
  {(pairsError || Boolean(ratingReview?.error) || parsedReviews?.success === false) && <p role="alert" className="mt-3 text-sm">{text.slots.messages.error}</p>}
  <SectionTabs label={ux.sections.activity} panels={[
    { id:"activity-action",label:ux.actionNeeded,icon:<BellRing size={16} aria-hidden="true"/>,badge:actionCount,content:<>
    <PairRequests rows={pairAction} positions={data.positions} headingId="pairs-action" reviews={reviews} />
  <section id="action-heading" className="mt-4" aria-labelledby="tab-activity-action">
   {!actionCount&&<EmptyState variant="activity" message={uiVi.nothingToDo} action={<ExploreEmptyAction />} />}
   <ul className="mt-3 grid gap-4 md:grid-cols-2">{groups.action.map(card)}
    {rideReviews.map(ride=>ride.reviewToken&&<ListCard as="li" key={ride.reviewToken} title={ride.title}>
      <p className="mt-1 text-sm">{cyclingV5Vi.bikes[ride.bike]}{ride.electric&&" · "+cyclingV5Vi.entry.electric}</p>
      {ride.arrival==="waypoint"&&<p className="text-sm">{cyclingV5Vi.entry.waypoint} · {ride.waypoint}</p>}
      <SlotForm gameId={ride.gameId} revision={ride.revision} playerId={ride.playerId} action="decide" rideReviewToken={ride.reviewToken}/>
    </ListCard>)}
    {queue.map((row,index)=>{
      const key=row.game_id+":"+row.player_id;
      const ride=queueRides.get(key);
      const choice=queueGroups.get(key);
      return <li key={key} className="list-card border-amber-200">
       <h3 className="font-bold">{row.title}</h3>
       <p className="mt-1 text-sm">{ux.anonymousPlayer(index+1)}{row.recruitment_position && " · "+positionVi.labels[row.recruitment_position]} · {text.slots.messages.pending}</p>
       {choice&&<p className="text-sm font-semibold">{choice}</p>}
       {ride&&<div className="mt-1 text-sm">
        <p>{cyclingV5Vi.bikes[ride.bike]}{ride.electric&&" · "+cyclingV5Vi.entry.electric}</p>
        {ride.arrival==="waypoint"&&<p>{cyclingV5Vi.entry.waypoint} · {ride.waypoint}</p>}
       </div>}
       <SlotForm gameId={row.game_id} revision={row.schedule_revision} playerId={row.player_id} action="decide"/>
      </li>;
    })}
   </ul>
  </section>
  </> },{id:"activity-upcoming",label:ux.upcoming,icon:<CalendarCheck size={16} aria-hidden="true"/>,content:<><PairRequests rows={pairUpcoming} positions={data.positions} headingId="pairs-upcoming" />
  <section id="upcoming-heading" className="mt-4" aria-labelledby="tab-activity-upcoming">{!groups.upcoming.length&&!pairUpcoming.length&&<EmptyState variant="activity" message={text.slots.emptyRequests} action={<ExploreEmptyAction />} />}<ul className="mt-3 grid gap-4 md:grid-cols-2">{groups.upcoming.map(card)}</ul></section>
  </> },{id:"activity-hosting",label:ux.hosting,icon:<Crown size={16} aria-hidden="true"/>,content:<><PairRequests rows={pairHosting} positions={data.positions} headingId="pairs-hosting" />
  <section id="hosting-heading" className="mt-4" aria-labelledby="tab-activity-hosting">{!futureHosts.length&&!pairHosting.length&&<EmptyState variant="activity" message={text.lifecycle.emptyHosted} action={<ExploreEmptyAction />} />}<ul className="mt-3 grid gap-4 md:grid-cols-2">{futureHosts.map(hostCard)}</ul></section>
  </> }]} />
  {(groups.history.length>0||pastHosts.length>0)&&<AccordionCard icon={<History size={18} aria-hidden="true"/>} title={ux.history} className="mt-8"><ul className="grid gap-4 md:grid-cols-2">{groups.history.map(card)}{pastHosts.map(hostCard)}</ul></AccordionCard>}
 </PageContainer></OfferClock>;
}
