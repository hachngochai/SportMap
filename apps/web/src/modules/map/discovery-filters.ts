import type {DiscoveryInput,VenueDiscoveryInput} from "./discovery-input";
import {defaultRadiusKm,distanceKm,type Bounds,type Point,type RadiusKm,type SearchArea} from "./search.ts";
import type {MapVenue} from "./providers/contract";
import {canonicalCriteria} from "../games/search-criteria.ts";
export type DiscoveryFilters={query?:string;area:SearchArea;areaLabel:string;venue:MapVenue|null;sportId:string;level:""|NonNullable<DiscoveryInput["level"]>;hours:string;soloOnly:boolean;waitlistOnly:boolean;endurance:DiscoveryInput["endurance"];domain?:DiscoveryInput["domain"];time?:DiscoveryInput["time"];criteria?:DiscoveryInput["criteria"]};
export type DiscoveryDraft=Omit<DiscoveryFilters,"area">&{areaMode:"country"|"radius";center:Point|null;radius:RadiusKm};
export type AreaDraft={center:Point|null;radius:RadiusKm;label:string};
export function areaDraft(filters:Pick<DiscoveryFilters,"area"|"areaLabel">):AreaDraft{return {center:filters.area.mode==="radius"?{...filters.area.center}:null,radius:filters.area.mode==="radius"?filters.area.radiusKm:defaultRadiusKm,label:filters.areaLabel};}
export function patchArea(filters:DiscoveryFilters,draft:AreaDraft,bounds:Bounds):DiscoveryFilters{
 return {...filters,venue:null,areaLabel:draft.center?draft.label:"",area:draft.center?{mode:"radius",center:draft.center,radiusKm:draft.radius}:{mode:"bounds",bounds}};
}
export function defaultFilters(bounds:Bounds):DiscoveryFilters{return {area:{mode:"bounds",bounds},areaLabel:"",venue:null,sportId:"",level:"",hours:"",soloOnly:false,waitlistOnly:false,endurance:undefined};}
export function draftFilters(applied:DiscoveryFilters):DiscoveryDraft{
  const {area,...filters}=applied;return {...structuredClone(filters),areaMode:area.mode==="radius"?"radius":"country",center:area.mode==="radius"?{...area.center}:null,radius:area.mode==="radius"?area.radiusKm:defaultRadiusKm};
}
export function applyDraft(draft:DiscoveryDraft,bounds:Bounds):DiscoveryFilters|null{
  const {areaMode,center,radius,...filters}=draft;if(areaMode==="radius"&&!center)return null;
  const venue=filters.venue&&areaMode==="radius"&&distanceKm(filters.venue.point,center!)>radius?null:filters.venue;
  return {...filters,venue,areaLabel:areaMode==="country"?"":filters.areaLabel,area:areaMode==="radius"?{mode:"radius",center:center!,radiusKm:radius}:{mode:"bounds",bounds}};
}
function canonicalArea(area:SearchArea):SearchArea{if(area.mode==="region")return {mode:"region",regionId:area.regionId,catalogVersion:area.catalogVersion};return area.mode==="radius"?{mode:"radius",center:{lng:area.center.lng,lat:area.center.lat},radiusKm:area.radiusKm}:{mode:"bounds",bounds:{west:area.bounds.west,south:area.bounds.south,east:area.bounds.east,north:area.bounds.north}};}
export function gameQuery(filters:DiscoveryFilters):DiscoveryInput{
  return {query:filters.query?.trim()||undefined,area:canonicalArea(filters.area),venueId:filters.venue?.id,sportId:filters.sportId||undefined,level:filters.sportId?filters.level||undefined:undefined,
    endurance:filters.endurance,domain:filters.domain,criteria:canonicalCriteria(filters.criteria),time:filters.time,soloOnly:filters.soloOnly||undefined,waitlistOnly:filters.waitlistOnly||undefined,
    tonight:filters.hours==="tonight"||undefined,hours:filters.hours==="24"?24:filters.hours==="48"?48:undefined};
}
export function venueQuery(filters:DiscoveryFilters):VenueDiscoveryInput{return {query:filters.query?.trim()||undefined,area:canonicalArea(filters.area),sportId:filters.sportId||undefined,venueId:filters.venue?.id};}
export function filterScope(filters:DiscoveryFilters,source:"games"|"venues"){return JSON.stringify(source==="games"?gameQuery(filters):venueQuery(filters));}
export function changeSport<T extends Pick<DiscoveryFilters,"sportId"|"level"|"endurance"|"venue"|"domain">&{criteria?:DiscoveryInput["criteria"]}>(filters:T,sportId:string):T{
  const venue=filters.venue&&sportId&&filters.venue.sportIds&&!filters.venue.sportIds.includes(sportId)?null:filters.venue;
  return {...filters,venue,sportId,level:"",endurance:undefined,domain:undefined,criteria:undefined};
}
