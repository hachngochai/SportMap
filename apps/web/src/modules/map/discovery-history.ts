import {z} from "zod";
import {discoveryInput} from "./discovery-input.ts";
import {defaultFilters,filterScope,gameQuery,type DiscoveryFilters} from "./discovery-filters.ts";
import {canonicalCriteria} from "../games/search-criteria.ts";
import type {Bounds} from "./search";
const venue=z.object({id:z.string().max(160),name:z.string().max(300),area:z.string().max(300),city:z.string().max(200).optional(),point:z.object({lng:z.number().min(-180).max(180),lat:z.number().min(-85).max(85)}),sportIds:z.array(z.string().max(64)).optional()});
const saved=z.object({version:z.literal(2),collection:z.enum(["games","venues"]),query:discoveryInput,areaLabel:z.string().max(300),venue:venue.nullable(),scroll:z.number().finite().min(0).max(10_000_000)});
// Only public search criteria are stored in this tab's history entry. Device GPS,
// results, authentication, and private player data never enter this contract.
export function savedDiscovery(filters:DiscoveryFilters,collection:"games"|"venues",scroll:number){
 const offset = Number.isFinite(scroll) ? Math.min(10_000_000, Math.max(0,scroll)) : 0;
 return saved.parse({version:2,collection,query:gameQuery(filters),areaLabel:filters.areaLabel,venue:filters.venue,scroll:offset});
}
type DiscoveryFlags={aa:boolean;v2:boolean;sessionPlans?:boolean};
export function restoreDiscovery(value:unknown,_bounds:Bounds,{aa,v2,sessionPlans}:DiscoveryFlags){
 const parsed=saved.safeParse(value);if(!parsed.success)return null;
 const {query:q,collection,areaLabel,venue,scroll}=parsed.data;
 if(q.venueId&&venue?.id!==q.venueId)return null;
 const criteria=v2&&q.criteria?canonicalCriteria({...q.criteria,pickleball:sessionPlans?q.criteria.pickleball:undefined}):undefined;
 const filters:DiscoveryFilters={query:q.query,area:q.area,areaLabel,venue:q.venueId&&venue?{...venue,gameCount:null}:null,sportId:q.sportId??"",level:q.level??"",hours:q.tonight?"tonight":q.hours?String(q.hours):"",soloOnly:!!q.soloOnly,waitlistOnly:!!q.waitlistOnly,endurance:q.endurance,domain:aa?q.domain:undefined,time:aa?q.time:undefined,criteria};
 return {filters,collection,scroll};
}

export function discoveryUrl(href:string,filters:DiscoveryFilters,collection:"games"|"venues",view?:"all"|"personalized"){
 const url=new URL(href),state=savedDiscovery(filters,collection,0),{query,...meta}=state,{query:queryText,...criteria}=query;
 url.searchParams.delete("tab");url.searchParams.delete("sport");
 if(view==="all")url.searchParams.set("view","all");else if(view==="personalized")url.searchParams.delete("view");
 if(queryText)url.searchParams.set("q",queryText);else url.searchParams.delete("q");
 url.searchParams.set("filters",JSON.stringify({...meta,query:criteria}));return url.pathname+url.search+url.hash;
}
function isSimpleDiscovery(filters:DiscoveryFilters,bounds:Bounds){
 if(filters.venue||filters.areaLabel||filters.level||filters.hours||filters.soloOnly||filters.waitlistOnly||filters.endurance||filters.domain||filters.time||filters.criteria)return false;
 const {sportId:_s,query:_q,...rest}=gameQuery(filters);
 return JSON.stringify(rest)===JSON.stringify(gameQuery(defaultFilters(bounds)));
}
export function canonicalDiscoveryUrl(href:string,filters:DiscoveryFilters,collection:"games"|"venues",bounds:Bounds,view?:"all"|"personalized"){
 const url=new URL(href);
 if(url.pathname!=="/")return null;
 if(isSimpleDiscovery(filters,bounds)){
  url.searchParams.delete("filters");
  if(collection==="venues")url.searchParams.set("tab","venues");else url.searchParams.delete("tab");
  if(view==="all")url.searchParams.set("view","all");else url.searchParams.delete("view");
  if(filters.sportId)url.searchParams.set("sport",filters.sportId);else url.searchParams.delete("sport");
  const text=filters.query?.trim();
  if(text)url.searchParams.set("q",text);else url.searchParams.delete("q");
  return url.pathname+url.search+url.hash;
 }
 return discoveryUrl(href,filters,collection,view);
}
export function readDiscoveryUrl(href:string,bounds:Bounds,flags:DiscoveryFlags){
 try{
  const url=new URL(href),raw=url.searchParams.get("filters");
  if(!raw){
   const q=url.searchParams.get("q")?.trim()||undefined;
   const tab=url.searchParams.get("tab")==="venues"?"venues" as const:"games" as const;
   const rawSport=url.searchParams.get("sport");
   const sportId=rawSport&&/^[a-z0-9-]{1,64}$/.test(rawSport)?rawSport:undefined;
   if(!q&&tab==="games"&&!sportId)return null;
   return restoreDiscovery({version:2,collection:tab,query:{area:{mode:"bounds",bounds},...(sportId?{sportId}:{}),...(q?{query:q}:{})},areaLabel:"",venue:null,scroll:0},bounds,flags);
  }
  if(raw.length>6000)return null;const state=JSON.parse(raw);return restoreDiscovery({...state,query:{...state.query,query:url.searchParams.get("q")??undefined},scroll:0},bounds,flags);
 }catch{return null;}
}
