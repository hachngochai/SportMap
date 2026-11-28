"use client";
import {uxV3Vi as v3} from "@/i18n/ux-v3-vi";
import {UnifiedSearch} from "./unified-search";
import type {Suggestion} from "./search-suggestions";
import {uxV4Vi as v4} from "@/i18n/ux-v4-vi";
import {coverageVi} from "@/i18n/coverage-vi";
import {deviceLocationVi} from "@/i18n/device-location-vi";
import {useRouter} from "next/navigation";

import {regionArea} from "./search-region";
import {canonicalDiscoveryUrl,discoveryUrl,readDiscoveryUrl} from "./discovery-history";
import Link from "next/link";
import {useEffect,useMemo,useRef,useState} from "react";
import {CalendarDays, ChevronRight, Flame, LayoutGrid, LocateFixed, MapPinned, Plus, RotateCcw, Settings2, SlidersHorizontal, Trophy, X} from "lucide-react";
import {aaVi as text} from "@/i18n/aa-vi";
import {discoveryV2Vi as v2} from "@/i18n/discovery-v2-vi";
import {vi as copy} from "@/i18n/vi";
import {discoveryVi as radar} from "@/i18n/discovery-vi";
import {productVi} from "@/i18n/product-vi";
import {locationPrivacy} from "@/i18n/location-privacy";
import {skillLevels} from "@/modules/games/skill-levels";
import dynamic from "next/dynamic";
const GameResults=dynamic(()=>import("@/modules/games/game-results").then(module=>module.GameResults));
const VenueResults=dynamic(()=>import("./venue-results").then(module=>module.VenueResults));
const DomainFilter=dynamic(()=>import("@/modules/games/domain-filter").then(module=>module.DomainFilter),{ssr:false});
const SearchCriteriaPicker=dynamic(()=>import("@/modules/games/search-criteria-picker").then(module=>module.SearchCriteriaPicker),{ssr:false});
import {canonicalCriteria,criteriaSummary,enduranceSearchLabel,requiresRatingFormat,type SearchCriteria} from "@/modules/games/search-criteria";
import {assessmentSchema} from "@/modules/games/sport-domain";
import type {GameTimeFilter} from "@/modules/games/time-domain";
import {timeSummary} from "@/modules/games/time-summary";
const TimePicker=dynamic(()=>import("@/modules/games/time-picker").then(module=>module.TimePicker),{ssr:false});
import {PageContainer,PageHeader} from "@/modules/ui/page";
import {TabBar} from "@/modules/ui/tab-bar";
import {RefreshButton} from "@/modules/ui/refresh-button";
import {AppliedFilter} from "@/modules/ui/applied-filter";
import {EmptyState} from "@/modules/ui/empty-state";
import {FilterDialog} from "@/modules/ui/filter-dialog";
import {MapLauncher} from "./map-launcher";
import {useRouteScroll} from "@/modules/ui/use-route-scroll";
const AreaFilter=dynamic(()=>import("./area-filter").then(module=>module.AreaFilter),{ssr:false});
const EnduranceFields=dynamic(()=>import("./endurance-fields").then(module=>module.EnduranceFields),{ssr:false});
import {scanGames,scanRadiiKm,defaultRadiusKm,type Bounds,type Point,type RadiusKm,type SearchArea} from "./search";
import {areaDraft,patchArea,changeSport,defaultFilters,gameQuery,venueQuery,filterScope,type AreaDraft,type DiscoveryFilters} from "./discovery-filters";
import {deviceSearchCenter} from "./location-types";
import {useDeviceLocation} from "./use-device-location";
import type {DiscoveryInput,VenueDiscoveryInput} from "./discovery-input";
import {useDiscoveryMemory,useDiscoveryHistory,type DiscoverySnapshot} from "./discovery-memory";
import {useDiscoveryResults} from "./use-discovery-results";
import {useMapPins} from "./use-map-pins";
import {savedDiscovery,restoreDiscovery} from "./discovery-history";
import type {CatalogVenue,DiscoveryPageData,DiscoveryResponse,VenueDiscoveryResponse} from "./discovery-contract";
import type {MapVenue} from "./providers/contract";
import {v6Vi} from "@/i18n/v6-vi";
import {hasManualSearch} from "@/modules/recommendations/contract";
import {useRecommendationUpdates} from "@/modules/recommendations/live-updates";
import {DiscoveryActivityCard,DiscoveryViewToggle,PlayerSuggestions} from "@/modules/recommendations/discovery-tools";
import {useDiscoveryLive} from "@/modules/live/discovery";
import {LiveRouteRefresh,useSportMapLive} from "@/modules/live/provider";
import {LivePulsePill} from "@/modules/ui/live-pulse-pill";
import {PinoArt} from "@/modules/ui/pino-art";
import {SportIcon} from "@/modules/ui/sport-icon";
import {cueMascot,cueMascotForSport,mascotAreaEvent} from "@/modules/ui/mascot-motion";
import {redesignVi} from "@/i18n/redesign-vi";
import {onboardingPath} from "@/modules/onboarding/contract";

const v6Copy=v6Vi.recommendations;

const gameKey=({game}:DiscoveryResponse["results"][number])=>game.id;
const venueKey=({venue}:VenueDiscoveryResponse["results"][number])=>venue.id;
type Picker="skill"|"time"|"more"|"advanced"|null;
export function Explore({data}:{data:DiscoveryPageData}){
 const router=useRouter();
 const {country,sports,now}=data,memory=useDiscoveryMemory(),history=useDiscoveryHistory();
 const liveStatus = useSportMapLive();
 const [restored]=useState(()=>{
  const entryId=typeof window!=="undefined" && window.history.state?.sportmapDiscoveryId;
  const previous=typeof entryId==="string" ? history.current.get(entryId) : undefined;
  if(previous)return previous;
  return data.initialFilters || data.v6?.view==="all" ? null : memory.current;
 });
 const [filters,setFilters]=useState<DiscoveryFilters>(()=>restored?.filters??data.initialFilters??defaultFilters(country.bounds));
 const [collection,setCollection]=useState<"games"|"venues">(restored?.collection??data.initialCollection??"games");
 const [view,setView]=useState<"personalized"|"all">(restored?.view??data.v6?.view??"all");
 const [mapSelectedId,setMapSelectedId]=useState<string|null>(null);
 const [nearCenter,setNearCenter]=useState<Point|null>(null);
 const [nearDismissed,setNearDismissed]=useState(false);
 const [selectedCardId,setSelectedCardId]=useState(restored?.selectedCardId),[returned,setReturned]=useState<DiscoverySnapshot>();
 const [scrollTarget,setScrollTarget]=useState<{y:number;key:number}|null>({y:restored?.scroll??0,key:0});
 const [picker,setPicker]=useState<Picker>(null),[mapOpen,setMapOpen]=useState(false),[desktop,setDesktop]=useState(false),[regionDraft,setRegionDraft]=useState<AreaDraft|null>(null);
 const [extras,setExtras]=useState({soloOnly:false,waitlistOnly:false});
 const [legacyDraft,setLegacyDraft]=useState<Pick<DiscoveryFilters,"domain"|"level"|"endurance">>({level:"",endurance:undefined});
 const mapScroll=useRef(0);
 const opener=useRef<HTMLElement|null>(null),entry=useRef<string|null>(null),resultsHeading=useRef<HTMLHeadingElement>(null),leaving=useRef(false),focusCard=useRef(restored?.selectedCardId);
 const findingVenues=collection==="venues",selectedVenue=filters.venue;
 useEffect(()=>{const media=window.matchMedia("(min-width:1024px)"),update=()=>setDesktop(media.matches);update();media.addEventListener("change",update);return()=>media.removeEventListener("change",update);},[]);
 const initialFilterDefaults=useMemo(()=>data.initialFilters??defaultFilters(country.bounds),[data.initialFilters,country.bounds]);
 const initialGameScope=useMemo(()=>filterScope(initialFilterDefaults,"games"),[initialFilterDefaults]);
 const initialVenueScope=useMemo(()=>filterScope(initialFilterDefaults,"venues"),[initialFilterDefaults]);
 const gameScope=useMemo(()=>filterScope(filters,"games"),[filters]),venueScope=useMemo(()=>filterScope(filters,"venues"),[filters]);
 const preferences=data.v6?.recommendations;
 const city=preferences?.city;
 const preferredAnchor=useMemo(()=>city?country.anchors.find(a=>a.label.toLocaleLowerCase("vi")===city.toLocaleLowerCase("vi")):undefined,[city,country.anchors]);
 const isCustomBounds=(area:SearchArea)=>area.mode==="bounds"&&(Math.abs(area.bounds.west-country.bounds.west)>0.05||Math.abs(area.bounds.east-country.bounds.east)>0.05||Math.abs(area.bounds.south-country.bounds.south)>0.05||Math.abs(area.bounds.north-country.bounds.north)>0.05);
 const hasArea=filters.area.mode!=="bounds"||isCustomBounds(filters.area);
 const activeSortCenter=useMemo<Point|undefined>(()=>{
  if(filters.area.mode!=="bounds"||hasArea||filters.venue)return undefined;
  if(nearCenter)return nearCenter;
  if(!nearDismissed&&preferredAnchor)return preferredAnchor.point;
  return undefined;
 },[filters.area.mode,hasArea,filters.venue,nearCenter,nearDismissed,preferredAnchor]);
 const query=useMemo<DiscoveryInput>(()=>JSON.parse(gameScope),[gameScope]);
 const venueInput=useMemo<VenueDiscoveryInput>(()=>{
  const base=JSON.parse(venueScope) as VenueDiscoveryInput;
  return activeSortCenter?{...base,sortCenter:activeSortCenter}:base;
 },[venueScope,activeSortCenter]);
 const mapPinsInput=useMemo<VenueDiscoveryInput>(()=>({
   area:filters.area.mode==="radius"?{mode:"bounds",bounds:country.bounds}:venueInput.area,
   sportId:venueInput.sportId,
   query:venueInput.query,
   venueId:venueInput.venueId,
 }),[filters.area.mode,country.bounds,venueInput.area,venueInput.sportId,venueInput.query,venueInput.venueId]);
 const mapPins=useMapPins(mapPinsInput,mapOpen && data.source==="database");
 const manualSearch=hasManualSearch(query,country.bounds);
 const personalized=!!preferences?.eligible && view==="personalized" && !findingVenues && !manualSearch;
 const serverPersonalized=!!preferences?.eligible && data.v6?.view!=="all" && data.initialCollection!=="venues" && !hasManualSearch(gameQuery(initialFilterDefaults),country.bounds);
 const personalInput=useMemo(()=>({revision:preferences?.revision??""}),[preferences?.revision]);
 const initialGames=data.source==="database"?data.initial:null;
 const live=useDiscoveryResults<DiscoveryInput | typeof personalInput,DiscoveryResponse>(
   personalized?"recommendations":"games",data.source==="database"&&!findingVenues?(personalized?personalInput:query):null,
   gameKey,personalized?data.v6?.initial??null:initialGames,
   restored!==null && (data.initialCollection==="venues" || personalized!==serverPersonalized || (!personalized && gameScope!==initialGameScope)),
   personalized?undefined:returned?.games??restored?.games,data.initialError);
 const catalog=useDiscoveryResults<typeof venueInput,VenueDiscoveryResponse>(
   "venues",findingVenues?venueInput:null,venueKey,data.initialVenues,
   restored!==null && (data.initialCollection!=="venues" || venueScope!==initialVenueScope),
   returned?.venues??restored?.venues,data.initialError),current=findingVenues?catalog:live;
 useRouteScroll(scrollTarget,!current.loading);
 useEffect(()=>{if(!current.loading&&focusCard.current){const card=document.getElementById("game-card-"+focusCard.current);if(card){card.focus({preventScroll:true});focusCard.current=undefined;}}},[current.loading,returned]);
 const sampleResults=useMemo(()=>data.source==="sample"&&!query.soloOnly&&!query.waitlistOnly?scanGames(data.games.filter(game=>!query.venueId||game.venue.id===query.venueId),query.area,{query:query.query,sportId:query.sportId,level:query.level,time:query.time,timeZone:country.timeZone,domain:query.domain,criteria:query.criteria,endurance:query.endurance,endsAt:query.hours?new Date(Date.parse(now)+query.hours*3_600_000).toISOString():undefined,tonightIn:query.tonight?country.timeZone:undefined},now):[],[data,query,now,country.timeZone]);
 const baselineGames=live.response?.results??(current.loading&&!data.v6?live.previousResponse?.results:undefined)??sampleResults,venuesResponse=catalog.response??(catalog.loading?catalog.previousResponse:undefined),venues=venuesResponse?.results??[];
 const liveView=useDiscoveryLive(baselineGames,personalized);
 const newRecommendations=useRecommendationUpdates(personalized?personalInput.revision:null,live.response,liveView.catalog,liveView.connected);
 const catalogChanged=newRecommendations>0;
 useEffect(() => { if (catalogChanged) cueMascot("peek_nudge"); }, [catalogChanged]);
 const games=liveView.games;
 const mapVenues=useMemo<MapVenue[]>(()=>{if(findingVenues)return venues.map(({venue})=>({...venue,gameCount:null}));const rows=new Map<string,MapVenue>();for(const {game}of games){const row=rows.get(game.venue.id);if(row)row.gameCount=(row.gameCount??0)+1;else rows.set(game.venue.id,{...game.venue,gameCount:1});}return [...rows.values()];},[findingVenues,games,venues]);
 const snapshot=useRef<DiscoverySnapshot|null>(null);
 const lastSynced=useRef<string|null>(null);
 useEffect(()=>{
  if(restored)return;
  const saved=restoreDiscovery(window.history.state?.sportmapDiscovery,country.bounds,{aa:!!data.aa,v2:!!data.v2,sessionPlans:data.sessionPlans})??readDiscoveryUrl(location.href,country.bounds,{aa:!!data.aa,v2:!!data.v2,sessionPlans:data.sessionPlans});
  if(saved){setFilters(saved.filters);setCollection(saved.collection);setScrollTarget({y:saved.scroll,key:Date.now()});}
 },[]);
 useEffect(()=>{
  const next:DiscoverySnapshot={filters,collection,view:data.v6?view:undefined,selectedCardId,scroll:memory.current?.scroll??0,
    games:(!personalized && live.snapshot)||memory.current?.games,venues:catalog.snapshot??memory.current?.venues};
  snapshot.current=next;
  memory.current=next;
  if(entry.current){
   history.current.set(entry.current,next);
   if(!leaving.current&&location.pathname==="/"){
    const target=canonicalDiscoveryUrl(location.href,filters,collection,country.bounds,next.view);
    const saved=savedDiscovery(filters,collection,next.scroll);
    const signature=(target??"")+"\0"+JSON.stringify({...saved,scroll:0});
    if(target&&(target!==location.pathname+location.search+location.hash||lastSynced.current!==signature)){
     lastSynced.current=signature;
     window.history.replaceState({...window.history.state,sportmapDiscovery:saved},"",target);
    }
   }
  }
 },[filters,collection,view,data.v6,personalized,selectedCardId,live.snapshot,catalog.snapshot,memory,history,country.bounds]);
 useEffect(()=>{
  leaving.current=false;
  const prior=window.history.scrollRestoration;window.history.scrollRestoration="manual";
  const id:string=window.history.state?.sportmapDiscoveryId??crypto.randomUUID();
  entry.current=id;
  const initial=snapshot.current;
  if(initial)history.current.set(id,initial);
  if(location.pathname==="/"){
   const currentPath=location.pathname+location.search+location.hash;
   const initialUrl=restored?(canonicalDiscoveryUrl(location.href,restored.filters,restored.collection,country.bounds,restored.view)??currentPath):currentPath;
   const saved=window.history.state?.sportmapDiscovery??(initial&&savedDiscovery(initial.filters,initial.collection,initial.scroll));
   if(initial)lastSynced.current=initialUrl+"\0"+JSON.stringify({...savedDiscovery(initial.filters,initial.collection,0),scroll:0});
   window.history.replaceState({...window.history.state,sportmapDiscoveryId:entry.current,sportmapDiscovery:saved},"",initialUrl);
  }
  const remember=()=>{if(snapshot.current){snapshot.current.scroll=window.scrollY;memory.current=snapshot.current;if(entry.current)history.current.set(entry.current,snapshot.current);}};
  const back=()=>{
   if(location.pathname!=="/")return;
   const id=window.history.state?.sportmapDiscoveryId,flags={aa:!!data.aa,v2:!!data.v2,sessionPlans:data.sessionPlans};
   const previous:DiscoverySnapshot=history.current.get(id)??restoreDiscovery(window.history.state?.sportmapDiscovery,country.bounds,flags)
    ??readDiscoveryUrl(location.href,country.bounds,flags)??{filters:defaultFilters(country.bounds),collection:"games",scroll:0};
   if(data.v6)setView(previous.view??(new URL(location.href).searchParams.get("view")==="all"?"all":"personalized"));
   entry.current=id??crypto.randomUUID();
   if(!id)window.history.replaceState({...window.history.state,sportmapDiscoveryId:entry.current},"");
   leaving.current=false;focusCard.current=previous.selectedCardId;setPicker(null);setMapOpen(false);setMapSelectedId(null);setRegionDraft(null);
   setFilters(previous.filters);setCollection(previous.collection);setSelectedCardId(previous.selectedCardId);setReturned(previous);setScrollTarget({y:previous.scroll,key:Date.now()});
  };
  const persist=()=>{remember();if(snapshot.current&&location.pathname==="/")window.history.replaceState({...window.history.state,sportmapDiscovery:savedDiscovery(snapshot.current.filters,snapshot.current.collection,snapshot.current.scroll)},"",location.href);},leave=()=>{persist();leaving.current=true;},scroll=()=>{if(!leaving.current)remember();};
  window.addEventListener("pagehide",persist);window.addEventListener("sportmap:leave-tab",leave);window.addEventListener("popstate",back);window.addEventListener("scroll",scroll,{passive:true});
  return()=>{leaving.current=true;window.history.scrollRestoration=prior;window.removeEventListener("pagehide",persist);window.removeEventListener("sportmap:leave-tab",leave);window.removeEventListener("popstate",back);window.removeEventListener("scroll",scroll);};
 },[memory,history]);

 // Privacy-safe "Gần tôi" locator:
 // - autoLocate ONLY checks already-granted browser permission (never triggers an unprompted popup!)
 //   so returning users who already allowed location immediately see nearest venues at the top.
 // - Explicit click calls getCurrentPosition() synchronously inside the tap handler so mobile
 //   browsers ALWAYS show the native permission dialog cleanly with zero "denied" error banners.
 // - Exact GPS stays transient in client memory and is immediately coarsened via deviceSearchCenter (0.01°).
 const nearMe=useDeviceLocation({
  bounds:country.bounds,
  autoLocate:true,
  onLocated:(device,automatic)=>{
   const center=deviceSearchCenter(device).point;
   setNearCenter(center);
   setNearDismissed(false);
   if(!automatic){
    cueMascot("radar_hop");
   }
  },
 });

 function commit(next:DiscoveryFilters,source=collection){
  if(source===collection&&filterScope(next,source)===filterScope(filters,collection)){setFilters(next);return;}
  if(snapshot.current&&entry.current){snapshot.current.scroll=window.scrollY;history.current.set(entry.current,snapshot.current);}
  const nextView=data.v6?view:undefined;
  const target=canonicalDiscoveryUrl(location.href,next,source,country.bounds,nextView)??discoveryUrl(location.href,next,source,nextView);
  const id=crypto.randomUUID();window.history.pushState({...window.history.state,sportmapDiscoveryId:id},"",target);entry.current=id;if(history.current.size>40)history.current.delete(history.current.keys().next().value!);
  setReturned(undefined);setSelectedCardId(undefined);setFilters(next);setCollection(source);
 }
 function focusSearch(){document.querySelector<HTMLInputElement>('.unified-search input')?.focus();}
 function chooseView(next:"personalized"|"all", nextFilters=filters){
  if (next===view && nextFilters===filters) return;
  if(snapshot.current&&entry.current){snapshot.current.scroll=window.scrollY;history.current.set(entry.current,snapshot.current);}
  const url=canonicalDiscoveryUrl(location.href,nextFilters,collection,country.bounds,next)??discoveryUrl(location.href,nextFilters,collection,next);
  const id=crypto.randomUUID();
  window.history.pushState({...window.history.state,sportmapDiscoveryId:id},"",url);
  entry.current=id;
  if(history.current.size>40)history.current.delete(history.current.keys().next().value!);
  setView(next);setFilters(nextFilters);setReturned(undefined);setSelectedCardId(undefined);
 }
 function selectSuggestion(item:Suggestion){
  if(item.kind==="game"){router.push('/games/'+encodeURIComponent(item.id));return;}
  if(item.kind==="sport"){
   const next={...changeSport(filters,item.id),query:item.remainder||undefined};
   if(!next.venue)setMapSelectedId(null);
   commit(next);return;
  }
  if(item.kind==="region"||item.kind==="conditions"){
   const next=item.kind==="conditions"?changeSport(filters,item.sportId):filters;
   setRegionDraft(null);setMapSelectedId(null);
   commit({...next,query:undefined,area:regionArea(item.region),areaLabel:[item.region.label,item.region.parentLabel].filter(Boolean).join(" · "),venue:null});return;
  }
  setMapSelectedId(item.venue.id);
  commit({...filters,query:undefined,venue:{...item.venue,gameCount:null}});
 }
 function openPicker(value:Picker,button:HTMLElement){opener.current=button;setPicker(value);if(value==="more")setExtras({soloOnly:filters.soloOnly,waitlistOnly:filters.waitlistOnly});if(value==="skill")setLegacyDraft({domain:filters.domain,level:filters.level,endurance:filters.endurance});}
 function openArea(button:HTMLElement){if(!mapOpen){mapScroll.current=window.scrollY;setRegionDraft(areaDraft(filters));}opener.current=button;setPicker(null);setMapOpen(true);}
 useEffect(() => {
   function fromAssistant(event: Event) {
     const trigger = (event as CustomEvent<HTMLElement|null>).detail;
     if (trigger) openArea(trigger);
   }
   window.addEventListener(mascotAreaEvent,fromAssistant);
   return () => window.removeEventListener(mascotAreaEvent,fromAssistant);
 }, [filters,mapOpen]);
 function focusResultsIfOpenerDisappears(){
  const control=opener.current;
  requestAnimationFrame(()=>{if(control&&!control.isConnected)resultsHeading.current?.focus();});
 }
 function applyTime(time:GameTimeFilter|undefined,hours=""){
  commit({...filters,time,hours});setPicker(null);focusResultsIfOpenerDisappears();
 }
 function closeMap(){
  setMapOpen(false);setRegionDraft(null);
  if(desktop) requestAnimationFrame(()=>{
    const control=opener.current?.isConnected?opener.current:resultsHeading.current;
    control?.focus({preventScroll:true});
    window.scrollTo({top:mapScroll.current,behavior:"instant"});
  });
 }
 function applyArea(){
  if(!regionDraft?.center)return;
  setMapSelectedId(null);
  commit(patchArea(filters,regionDraft,country.bounds));setRegionDraft(null);cueMascot("radar_hop");
  if(!desktop){closeMap();focusResultsIfOpenerDisappears();}
 }
 function applyRadiusDirect(center:Point,radiusKm:RadiusKm,label:string){
  setMapSelectedId(null);
  const next:DiscoveryFilters={...filters,venue:null,area:{mode:"radius",center,radiusKm},areaLabel:label};
  setRegionDraft(null);
  if(data.v6&&view==="personalized")chooseView("all",next);else commit(next);
  cueMascot("radar_hop");
  if(!desktop){closeMap();focusResultsIfOpenerDisappears();}
 }
 function applyViewportBounds(bounds:Bounds){
  setMapSelectedId(null);
  commit({...filters,venue:null,area:{mode:"bounds",bounds},areaLabel:v2.mapViewportArea});
  setRegionDraft(null);cueMascot("radar_hop");
  if(!desktop){closeMap();focusResultsIfOpenerDisappears();}
 }
 function selectMapSport(sportId:string){
  const next=changeSport(filters,sportId);
  if(!next.venue)setMapSelectedId(null);
  if(data.v6&&view==="personalized")chooseView("all",next);else commit(next);
  if(sportId)cueMascotForSport(sportId);else cueMascot("wave");
 }
 function clearArea(){
  nearMe.cancel();
  setRegionDraft(null);
  setMapSelectedId(null);
  commit({...filters,area:{mode:"bounds",bounds:country.bounds},areaLabel:""});
 }
 function clearVenue(){
  setMapSelectedId(null);
  commit({...filters,venue:null});
 }
 function clearAllFilters(){
  nearMe.cancel();
  setRegionDraft(null);
  setMapSelectedId(null);
  commit(defaultFilters(country.bounds));
  cueMascot("wave");
 }
 function editCriteria(button:HTMLElement){openPicker("skill",button);}
 function patchCriteria(patch:Partial<SearchCriteria>){const next=filters.criteria?canonicalCriteria({...filters.criteria,...patch}):undefined;commit({...filters,criteria:next});}
 function findAtVenue(venue:CatalogVenue){setMapSelectedId(venue.id);commit({...filters,venue:{...venue,gameCount:null}},"games");requestAnimationFrame(()=>resultsHeading.current?.focus());}
 function findNearVenue(venue:CatalogVenue){setRegionDraft(null);setMapSelectedId(null);commit({...filters,venue:null,area:{mode:"radius",center:venue.point,radiusKm:defaultRadiusKm},areaLabel:venue.name},"games");requestAnimationFrame(()=>resultsHeading.current?.focus());}
 const areaLabel=hasArea?(filters.areaLabel.split(" · ")[0]||(filters.area.mode==="bounds"?v2.mapViewportArea:text.selectedPoint)):redesignVi.discover.allRegions;
 // Keep the location pill strictly synchronized with the active query scope:
 // explicit area -> chosen area; "Dành cho bạn" -> user's city; "Tất cả" / nationwide filter -> "Toàn quốc".
 const visibleArea=hasArea?areaLabel:personalized&&city?city:redesignVi.discover.allRegions;
 const isNearMeActive=Boolean(nearCenter)||(filters.area.mode==="radius"&&filters.areaLabel===v2.nearDevice);
 const isNearCitySort=!nearCenter&&Boolean(activeSortCenter&&preferredAnchor);
 const nearMeUnavailable=["timeout","unsupported","unavailable","imprecise","outside"].includes(nearMe.status);
 const count=findingVenues?venues.length:games.length,skillLabel=enduranceSearchLabel(filters.sportId)??v2.skill;
 const criteria=filters.criteria,levelLabel=criteria?.level?criteriaSummary({version:2,sportId:criteria.sportId,level:criteria.level}):"";
 const advancedCount=[filters.time||filters.hours,criteria||filters.level||filters.domain||filters.endurance,filters.soloOnly,filters.waitlistOnly].filter(Boolean).length;
 const activePrimaryFilterCount=[Boolean(filters.query),Boolean(filters.sportId),hasArea,Boolean(selectedVenue)].filter(Boolean).length+(!findingVenues?advancedCount:0);
 const showView = !!preferences?.eligible && !findingVenues && !manualSearch;
 const regionEditor=<AreaFilter
   key={personalized?"personalized":"all"}
   applied={filters.area}
   appliedLabel={filters.areaLabel}
   hasAppliedArea={hasArea}
   draft={regionDraft}
   onChange={setRegionDraft}
   onClearArea={clearArea}
   onApplyBounds={applyViewportBounds}
   onApplyRadius={applyRadiusDirect}
   country={country}
   preferredCity={personalized?city:undefined}
   places={data.source==="sample"?data.places:undefined}
   canGeocode={data.source==="database"&&data.canGeocode===true}
   venues={current.loading?[]:mapVenues}
   catalogVenues={venues.map(({venue})=>venue)}
   mapPins={data.source==="database"?mapPins.pins:undefined}
   mapPinsLoading={data.source==="database"?mapPins.loading:false}
   databaseMode={data.source==="database"}
   sports={sports}
   activeSportId={filters.sportId}
   onSelectSport={selectMapSport}
   selectedVenueId={mapSelectedId??undefined}
   onSelectVenue={id=>setMapSelectedId(id||null)}
   onFindAtVenue={venue=>{findAtVenue(venue);if(!desktop)closeMap();}}
   onFindNearVenue={venue=>{findNearVenue(venue);if(!desktop)closeMap();}}
 />;
 return <PageContainer className="discovery-page" onClickCapture={event=>{
   if(!(event.target instanceof Element)||event.ctrlKey||event.metaKey||event.shiftKey||event.altKey)return;
   const link=event.target.closest<HTMLAnchorElement>('article a[href^="/games/"]');
   if(link&&memory.current){
    const id=link.pathname.split("/")[2];
    memory.current.scroll=window.scrollY;memory.current.selectedCardId=id;setSelectedCardId(id);leaving.current=true;
    if(entry.current)history.current.set(entry.current,{...memory.current});
   }
 }}>
  <div className="sm-discovery-head">
    <PageHeader title={v2.title} action={data.canCreateGame?<Link href="/games/new" prefetch={false} className="sm-btn-primary" onClick={()=>cueMascot("whistle")}><Plus size={18} aria-hidden="true"/>{productVi.create}</Link>:undefined}/>
    <div className="sm-discovery-location">
      <LivePulsePill connection={liveStatus.enabled?liveStatus.connection:undefined} expired={liveStatus.expired} area={visibleArea} onArea={openArea}/>
      <button
        type="button"
        className="sm-near-me-btn"
        aria-pressed={isNearMeActive}
        disabled={nearMe.status==="locating"}
        onClick={()=>{
          if(isNearMeActive){
            setNearCenter(null);
            setNearDismissed(true);
            if(filters.area.mode==="radius"&&filters.areaLabel===v2.nearDevice)clearArea();
          }else{
            nearMe.locate(false);
          }
        }}
      >
        <LocateFixed size={15} aria-hidden="true"/>
        {nearMe.status==="locating"?radar.nearMeLocating:radar.nearMeAction}
      </button>
      {preferences&&<Link href="/settings#recommendations" prefetch={false} className="sm-btn-secondary size-11 p-0" aria-label={v6Copy.change}><Settings2 size={18} aria-hidden="true"/></Link>}
      {data.v6?.resumeProfile&&<Link href={onboardingPath("/")} prefetch={false} className="sm-action-link">{v6Vi.onboarding.resume}</Link>}
    </div>
  </div>
  {nearMeUnavailable&&(
    <div role="status" className="mb-3 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-amber-200 bg-amber-50/90 px-3 py-2 text-xs text-amber-950">
      <span>{deviceLocationVi.statuses[nearMe.status as keyof typeof deviceLocationVi.statuses]}</span>
      <div className="flex items-center gap-2">
        <button type="button" className="font-bold underline" onClick={e=>openArea(e.currentTarget)}>{v4.searchManual}</button>
        <button type="button" aria-label={v2.remove} className="p-1" onClick={()=>nearMe.cancel()}><X size={14}/></button>
      </div>
    </div>
  )}
  <div className="discovery-controls sm-discovery-controls">
   <div className="sm-discovery-search">
    <UnifiedSearch
      compact
      value={filters.query??""}
      area={hasArea?filters.area:undefined}
      sportId={filters.sportId||undefined}
      onText={query=>{
        const trimmed=query.trim();
        commit({...filters,query:trimmed||undefined,venue:trimmed?null:filters.venue});
        if(trimmed)cueMascot("scout");
      }}
      onSelect={item=>{cueMascot(item.kind==="sport"?"signature":"scout");selectSuggestion(item);}}
    />
    {!findingVenues&&<button type="button" className="sm-btn-secondary sm-filter-trigger" aria-label={redesignVi.discover.filters}
      aria-haspopup="dialog" aria-expanded={!!picker} onClick={event=>{cueMascot("scout");openPicker("advanced",event.currentTarget);}}>
      <SlidersHorizontal size={19} aria-hidden="true"/>
      {advancedCount>0&&<span className="sm-filter-count" aria-label={redesignVi.discover.filterCount(advancedCount)}>{advancedCount}</span>}
    </button>}
   </div>
   <div className="sm-sport-strip" role="group" aria-label={copy.sportFilter}>
     <button type="button" className="sm-btn-soft" aria-pressed={!filters.sportId&&!personalized} onClick={()=>{const next=changeSport(filters,"");if(!next.venue)setMapSelectedId(null);if(personalized)chooseView("all",next);else commit(next);cueMascot("wave");}}><LayoutGrid size={15} aria-hidden="true"/>{redesignVi.discover.allSports}</button>
     {sports.map(sport=><button type="button" key={sport.id} className="sm-btn-soft" aria-pressed={filters.sportId===sport.id}
       onClick={()=>{const next=changeSport(filters,sport.id);if(!next.venue)setMapSelectedId(null);if(data.v6&&view==="personalized")chooseView("all",next);else commit(next);cueMascotForSport(sport.id);}}>
       <SportIcon sportId={sport.id} fallback={sport.icon} size={15} />{sport.name.vi}
     </button>)}
   </div>
   <div className="discovery-active-chips" aria-label={radar.applied}>
    {filters.query&&<AppliedFilter label={v4.text(filters.query)} onEdit={()=>focusSearch()} onRemove={()=>commit({...filters,query:undefined})} removeLabel={v4.removeText}/>}
    {filters.sportId&&<AppliedFilter label={sports.find(s=>s.id===filters.sportId)?.name.vi??filters.sportId} onEdit={()=>focusSearch()} onRemove={()=>{const next=changeSport(filters,"");if(!next.venue)setMapSelectedId(null);commit(next);}} removeLabel={v4.removeSport}/>}
    {hasArea&&<AppliedFilter label={areaLabel+(filters.area.mode==="radius"?` · ${filters.area.radiusKm} km`:"")} onEdit={button=>openArea(button)} onRemove={clearArea} removeLabel={v3.clearRegion}/>}
    {selectedVenue&&<AppliedFilter label={selectedVenue.name} onEdit={()=>focusSearch()} onRemove={clearVenue} removeLabel={v4.removeVenue}/>}
    {activePrimaryFilterCount>=2&&(
      <button type="button" className="sm-clear-all-chip" onClick={clearAllFilters}>
        <RotateCcw size={13} aria-hidden="true"/>
        {radar.clearAllFilters}
      </button>
    )}
   </div>
   <div className="discovery-active-chips">
    {!findingVenues&&(filters.time||filters.hours)&&<AppliedFilter label={v2.time+" · "+(data.aa?timeSummary(filters.time):filters.hours==="24"?copy.next24h:filters.hours==="48"?copy.next48h:v2.tonight)} onEdit={button=>openPicker("time",button)} onRemove={()=>commit({...filters,time:undefined,hours:""})} removeLabel={v2.clearTime}/>}
    {!findingVenues&&filters.sportId&&(criteria?.level||filters.level||filters.domain)&&<AppliedFilter label={skillLabel+(levelLabel?" · "+levelLabel:"")} onEdit={editCriteria}
      onRemove={()=>criteria?patchCriteria({level:undefined,includeUnclassified:undefined}):commit({...filters,level:"",domain:undefined})} removeLabel={v2.clearSkill}/>}
    {!findingVenues&&criteria?.formatIds&&<AppliedFilter label={v2.format+" · "+criteriaSummary({version:2,sportId:criteria.sportId,formatIds:criteria.formatIds})} onEdit={editCriteria} onRemove={()=>patchCriteria({formatIds:undefined,...(criteria.level&&requiresRatingFormat(criteria.level.systemId)?{level:undefined,includeUnclassified:undefined}:{})})} removeLabel={v2.clearFormat}/>}
    {!findingVenues&&criteria?.disciplineId&&<AppliedFilter label={criteriaSummary({version:2,sportId:criteria.sportId,disciplineId:criteria.disciplineId})} onEdit={editCriteria} onRemove={()=>patchCriteria({disciplineId:undefined,level:undefined,metrics:undefined,includeUnclassified:undefined})} removeLabel={v2.clearDiscipline}/>}
    {!findingVenues&&criteria?.metrics&&Object.keys(criteria.metrics).filter(key=>!key.endsWith("Max")||criteria.metrics?.[key.slice(0,-3)+"Min"]===undefined).map(key=>{const pair=key.endsWith("Min")?key.slice(0,-3)+"Max":key,metrics={[key]:criteria.metrics![key],...(criteria.metrics![pair]!==undefined?{[pair]:criteria.metrics![pair]}:{})};return <AppliedFilter key={key} label={criteriaSummary({version:2,sportId:criteria.sportId,metrics})} onEdit={editCriteria} onRemove={()=>{const next={...criteria.metrics};delete next[key];delete next[pair];patchCriteria({metrics:next});}} removeLabel={v2.clearMetric+" · "+criteriaSummary({version:2,sportId:criteria.sportId,metrics})}/>;})}
    {!findingVenues&&criteria?.context&&Object.keys(criteria.context).map(key=><AppliedFilter key={key} label={criteriaSummary({version:2,sportId:criteria.sportId,context:{[key]:criteria.context![key]}})} onEdit={editCriteria} onRemove={()=>{const context={...criteria.context};delete context[key];patchCriteria({context});}} removeLabel={v2.remove+" "+criteriaSummary({version:2,sportId:criteria.sportId,context:{[key]:criteria.context![key]}})}/>)}
    {!findingVenues&&criteria?.purpose&&<AppliedFilter label={v2.purpose+" · "+v2[criteria.purpose]} onEdit={editCriteria} onRemove={()=>patchCriteria({purpose:undefined})} removeLabel={v2.clearPurpose}/>}
    {!findingVenues&&filters.soloOnly&&<AppliedFilter label={copy.soloFilter} onEdit={button=>openPicker("more",button)} onRemove={()=>commit({...filters,soloOnly:false})} removeLabel={copy.soloFilter}/>} {!findingVenues&&filters.waitlistOnly&&<AppliedFilter label={radar.waitlistOnly} onEdit={button=>openPicker("more",button)} onRemove={()=>commit({...filters,waitlistOnly:false})} removeLabel={radar.waitlistOnly}/>} {selectedVenue&&!findingVenues&&<button type="button" className="sm-action-link" aria-label={radar.filterVenueClear} onClick={clearVenue}>{selectedVenue.name}<X size={14}/></button>}
   </div>
  </div>
  <div className="sm-discovery-segments" data-two={showView}>
    <TabBar className="compact-tabs" label={radar.sources} value={collection} items={[
      {id:"games",label:radar.games,icon:<Flame size={15} aria-hidden="true"/>},
      {id:"venues",label:radar.venues,icon:<MapPinned size={15} aria-hidden="true"/>},
    ]} onChange={value=>{cueMascot(value==="venues"?"scout":"whistle");commit(filters,value as "games"|"venues");}}/>
    {showView&&<DiscoveryViewToggle selected={view} onChange={next=>{cueMascot(next==="personalized"?"signature":"wave");chooseView(next);}}/>}
    <MapLauncher open={mapOpen} blocked={!!picker} onOpen={button=>{if(!mapOpen)cueMascot("radar_hop");mapOpen&&desktop?closeMap():openArea(button);}}/>
  </div>
  {picker==="advanced"&&<FilterDialog title={redesignVi.discover.filters} className="sm-mobile-sheet" returnFocus={opener.current}
    canApply={false} hideApply onCancel={()=>setPicker(null)} onApply={()=>{}}>
      <button type="button" className="sm-menu-item" onClick={()=>setPicker("time")}><CalendarDays size={19} aria-hidden="true"/>{v2.time}<ChevronRight size={16} aria-hidden="true"/></button>
      {filters.sportId?<button type="button" className="sm-menu-item" onClick={()=>{setLegacyDraft({domain:filters.domain,level:filters.level,endurance:filters.endurance});setPicker("skill");}}>
        <Trophy size={19} aria-hidden="true"/>{skillLabel}<ChevronRight size={16} aria-hidden="true"/>
      </button>:<p className="text-sm text-slate-600">{v2.chooseSport}</p>}
      {data.canSignIn&&<button type="button" className="sm-menu-item" onClick={()=>{setExtras({soloOnly:filters.soloOnly,waitlistOnly:filters.waitlistOnly});setPicker("more");}}>
        <SlidersHorizontal size={19} aria-hidden="true"/>{v2.more}<ChevronRight size={16} aria-hidden="true"/>
      </button>}
  </FilterDialog>}
  {picker==="skill"&&filters.sportId&&(data.v2?<SearchCriteriaPicker sportId={filters.sportId} sessionPlans={data.sessionPlans} value={filters.criteria} onApply={value=>{commit({...filters,criteria:value,domain:undefined,level:"",endurance:undefined});setPicker(null);}} onCancel={()=>setPicker(null)} returnFocus={opener.current}/>:<FilterDialog title={v2.skillTitle} applyLabel={v2.applySkill} returnFocus={opener.current} canApply={!legacyDraft.domain||assessmentSchema.safeParse(legacyDraft.domain.assessment).success} onCancel={()=>setPicker(null)} onApply={()=>{commit({...filters,...legacyDraft});setPicker(null);}}>{data.aa?<DomainFilter key={filters.sportId} hidePosition sportId={filters.sportId} value={legacyDraft.domain} onChange={domain=>setLegacyDraft({...legacyDraft,domain,level:"",endurance:undefined})}/>:<label className="field-label">{v2.skill}<select value={legacyDraft.level} onChange={e=>setLegacyDraft({...legacyDraft,level:e.target.value as DiscoveryFilters["level"]})}><option value="">{copy.anyLevel}</option>{skillLevels.map(level=><option key={level} value={level}>{copy.levels[level]}</option>)}</select></label>}{!data.aa&&(filters.sportId==="running"||filters.sportId==="cycling")&&<EnduranceFields sport={filters.sportId} value={legacyDraft.endurance} draftOnly onApply={endurance=>setLegacyDraft({...legacyDraft,endurance})}/>}</FilterDialog>)}
  {picker==="time"&&data.aa&&<TimePicker value={filters.time} now={now} timeZone={country.timeZone} returnFocus={opener.current} onCancel={()=>setPicker(null)} onApply={applyTime}/>}
  {picker==="time"&&!data.aa&&<FilterDialog title={v2.time} applyLabel={v2.applyTime} returnFocus={opener.current} canApply onCancel={()=>setPicker(null)} onApply={()=>setPicker(null)}><label className="field-label">{copy.time}<select value={filters.hours} onChange={e=>applyTime(undefined,e.target.value)}><option value="">{copy.anyTime}</option><option value="tonight">{v2.tonight}</option><option value="24">{copy.next24h}</option><option value="48">{copy.next48h}</option></select></label></FilterDialog>}
  {picker==="more"&&<FilterDialog title={v2.more} applyLabel={v2.applyMore} returnFocus={opener.current} canApply onCancel={()=>setPicker(null)} onApply={()=>{commit({...filters,...extras});setPicker(null);}}>{data.canSignIn&&<><label className="flex min-h-11 items-center gap-3"><input type="checkbox" checked={extras.soloOnly} onChange={e=>setExtras({soloOnly:e.target.checked,waitlistOnly:false})}/>{copy.soloFilter}</label>{data.canFindWaitlist&&<label className="flex min-h-11 items-center gap-3"><input type="checkbox" checked={extras.waitlistOnly} onChange={e=>setExtras({waitlistOnly:e.target.checked,soloOnly:false})}/>{radar.waitlistOnly}</label>}</>}</FilterDialog>}
  {mapOpen&&!desktop&&<FilterDialog title={v2.areaTitle} className="area-picker" applyLabel={v2.applyArea} closeLabel={v2.closeMap} returnFocus={opener.current} canApply={!!regionDraft?.center} onCancel={closeMap} onApply={applyArea}>{regionEditor}</FilterDialog>}
  <div className={mapOpen && desktop ? "discovery-body has-map" : "discovery-body"}>
   <section aria-busy={current.loading||current.loadingMore} className="discovery-results">
    {!findingVenues&&data.v6?.activity?.urgent&&<DiscoveryActivityCard game={data.v6.activity.urgent} urgent/>}
    <div className="mb-2 flex flex-wrap items-center justify-between gap-2"><h2 ref={resultsHeading} tabIndex={-1} className="text-lg font-bold">{findingVenues?radar.venueHeading:filters.waitlistOnly?radar.waitlistHeading:personalized?v6Copy.heading:copy.resultHeading}</h2><div className="flex flex-wrap items-center gap-2">
      {findingVenues&&data.sessionPlans&&<Link prefetch={false} href={"/catalog-coverage"+(filters.sportId?"?sport="+encodeURIComponent(filters.sportId):"")} className="sm-action-link min-h-11">{coverageVi.title}</Link>}
      {catalogChanged&&<RefreshButton compact updateAvailable onRefresh={current.retry} busy={current.loading}/>}
    </div></div>
    {(count>0||current.loading||catalogChanged)&&<p role="status" className="mb-3 text-sm text-slate-600">{current.loading?text.updating:catalogChanged?v6Vi.live.changed(newRecommendations):findingVenues?radar.venueCount(count):copy.count(count)}{!current.loading&&!catalogChanged&&current.response?.hasMore?` · ${radar.moreAvailable}`:""}</p>}
    {!findingVenues&&<LiveRouteRefresh showStatus={false}/>}
    {findingVenues&&!hasArea&&!selectedVenue&&(
      activeSortCenter?(
        <div className="sm-radius-quick-bar">
          <span className="flex items-center gap-1.5 text-xs font-semibold text-emerald-900">
            <LocateFixed size={14} aria-hidden="true" className="shrink-0 text-emerald-700"/>
            {isNearCitySort&&preferredAnchor?radar.nearCitySortedAll(preferredAnchor.label):radar.nearMeSortedAll}
          </span>
          <div className="flex flex-wrap items-center gap-1.5">
            {scanRadiiKm.map(km=>(
              <button
                type="button"
                key={km}
                className="sm-radius-mini-pill"
                onClick={()=>applyRadiusDirect(activeSortCenter,km,isNearCitySort&&preferredAnchor?preferredAnchor.label:v2.nearDevice)}
              >
                ≤ {km} km
              </button>
            ))}
            <button
              type="button"
              className="sm-radius-mini-clear"
              onClick={()=>{setNearCenter(null);setNearDismissed(true);}}
            >
              <X size={12} aria-hidden="true"/>
              {radar.nearMeClearSort}
            </button>
          </div>
        </div>
      ):(
        <div className="sm-near-proactive-bar">
          <span className="flex items-center gap-2 text-xs font-medium text-slate-700">
            <LocateFixed size={15} aria-hidden="true" className="shrink-0 text-emerald-700"/>
            {radar.nearMeProactiveHint}
          </span>
          <button
            type="button"
            className="sm-near-me-btn"
            disabled={nearMe.status==="locating"}
            onClick={()=>nearMe.locate(false)}
          >
            <LocateFixed size={14} aria-hidden="true"/>
            {nearMe.status==="locating"?radar.nearMeLocating:radar.nearMeProactiveCta}
          </button>
        </div>
      )
    )}
    {filters.area.mode==="radius"&&(
      <div className="sm-radius-quick-bar">
        <span className="text-xs font-medium text-emerald-900">
          {isNearMeActive?radar.nearMeActive(filters.area.radiusKm):text.distance}
        </span>
        <div className="flex flex-wrap items-center gap-1.5">
          {scanRadiiKm.map(km=>(
            <button
              type="button"
              key={km}
              className="sm-radius-mini-pill"
              aria-pressed={filters.area.mode==="radius"&&filters.area.radiusKm===km}
              onClick={()=>{
                if(filters.area.mode!=="radius")return;
                setRegionDraft(null);
                commit({...filters,area:{mode:"radius",center:filters.area.center,radiusKm:km}});
              }}
            >
              {km} km
            </button>
          ))}
          <button type="button" className="sm-radius-mini-clear" onClick={clearArea}>
            <X size={12} aria-hidden="true"/>
            {v2.clearRadius}
          </button>
        </div>
      </div>
    )}
    {current.error&&<div role="alert" className="mb-4 rounded-lg border border-amber-200 bg-amber-50 p-4"><p>{current.error==="time"?v4.expiredTime:current.error==="region"?v3.regionUnavailable:current.error==="invalid"?copy.invalidArea:findingVenues?radar.venueUnavailable:copy.discoveryUnavailable}</p>
      {current.error==="time"?<button type="button" className="filter-button mt-3" onClick={()=>commit({...filters,time:undefined,hours:""})}>{v2.clearTime}</button>
      :<button type="button" className="filter-button mt-3" onClick={current.retry}>{copy.retry}</button>}</div>}
    {current.loading&&count>0&&<p className="mb-3 text-sm text-slate-600">{text.previousResults}</p>}
    {count>0?<div inert={current.loading} className={current.loading?"opacity-60":""}>{findingVenues?<VenueResults results={venues} sports={sports} selected={mapSelectedId??selectedVenue?.id} sample={data.source==="sample"} wide={!mapOpen||!desktop} onFindExact={findAtVenue} onFindGames={findNearVenue} onLocate={(venue,button)=>{setMapSelectedId(venue.id);openArea(button);}}/>:<GameResults selectedGame={selectedCardId} results={games} sports={sports} selectedVenue={mapSelectedId??selectedVenue?.id??null} wide={!mapOpen||!desktop} now={now} language="vi" copy={copy} timeZone={country.timeZone} sample={data.source==="sample"} canSignIn={data.canSignIn} boundary={data.v6?.boundary}/>}</div>:current.loading?<div aria-hidden="true" className="grid gap-3"><div className="h-52 rounded-xl border border-slate-200 bg-white"/><div className="h-52 rounded-xl border border-slate-200 bg-white"/></div>:!current.error&&
      (findingVenues?<EmptyState message={v4.venueEmpty} action={<div className="flex flex-wrap justify-center gap-2">
        <Link href="/venues/propose" prefetch={false} className="sm-btn-soft">{v4.suggestVenue}</Link>
        {hasArea&&<button type="button" className="sm-btn-secondary" onClick={clearArea}>{v4.expand}</button>}
        {activePrimaryFilterCount>=1&&<button type="button" className="sm-btn-secondary" onClick={clearAllFilters}>{radar.clearAllFilters}</button>}
      </div>}/>:<EmptyState message={redesignVi.discover.empty(hasArea?areaLabel:personalized?(city??""):"")} icon={data.v6&&<PinoArt pose="think" autonomous size={108}/>} action={<div className="flex flex-wrap justify-center gap-2">
        {data.canUseCore&&<Link prefetch={false} href="/intents#post-intent" className="sm-btn-soft"><Plus size={17} aria-hidden="true"/>{redesignVi.discover.invite}</Link>}
        {(personalized||manualSearch)&&<button type="button" className="sm-btn-secondary" onClick={()=>chooseView("all",defaultFilters(country.bounds))}>{redesignVi.discover.all}</button>}
      </div>}/>)}
    {!current.loading&&current.response?.nextCursor&&<div className="mt-5 flex flex-wrap items-center gap-3">{current.moreError&&<p role="alert" className="text-sm">{current.moreError==="cursor"?radar.pageExpired:radar.pageUnavailable}</p>}<button type="button" className="filter-button" disabled={current.loadingMore} onClick={current.moreError==="cursor"?current.retry:current.loadMore}>{current.loadingMore?radar.loadingMore:current.moreError==="cursor"?radar.restartResults:findingVenues?radar.moreVenues:radar.moreGames}</button></div>}
    {!findingVenues&&data.v6?.activity?.next&&<DiscoveryActivityCard game={data.v6.activity.next}/>}
    {personalized&&data.v6?.players&&<PlayerSuggestions players={data.v6.players} sports={sports}/>}
   </section>
   {mapOpen&&desktop&&<aside className="discovery-map-panel" aria-label={v2.map}><header className="flex items-center justify-between gap-3"><h2 className="font-semibold">{v2.map}</h2><button type="button" className="filter-button size-11 p-0" aria-label={v2.closeMap} onClick={closeMap}><X size={18}/></button></header>{regionEditor}{regionDraft&&<div className="area-apply-bar"><button type="button" className="filter-button" onClick={()=>setRegionDraft(null)}>{text.cancel}</button><button type="button" className="primary-button" disabled={!regionDraft.center} onClick={applyArea}>{v2.applyArea}</button></div>}</aside>}
  </div>
  <footer className="mt-8 border-t border-slate-200 py-4 text-sm text-slate-600"><Link prefetch={false} href="/privacy?lang=vi">{locationPrivacy.vi.title}</Link>{data.source==="sample"&&<span className="ml-3">{copy.sampleNote}</span>}</footer>
 </PageContainer>;
}
