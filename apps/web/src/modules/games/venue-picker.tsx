"use client";
import {useMemo,useRef,useState} from "react";
import Link from "next/link";
import {Map as MapIcon} from "lucide-react";
import {FilterDialog} from "@/modules/ui/filter-dialog";
import {NameSearch} from "@/modules/map/name-search";
import {RegionPicker} from "@/modules/map/region-picker";
import {regionArea} from "@/modules/map/search-region";
import {AreaFilter} from "@/modules/map/area-filter";
import {useDiscoveryResults} from "@/modules/map/use-discovery-results";
import {uxV3Vi as copy} from "@/i18n/ux-v3-vi";
import {discoveryVi} from "@/i18n/discovery-vi";
import type {CatalogVenue,VenueDiscoveryResponse} from "@/modules/map/discovery-contract";
import type {Country} from "@/modules/map/country";
import type {SearchArea} from "@/modules/map/search";
import type {AreaDraft} from "@/modules/map/discovery-filters";
export type VenueChoice=CatalogVenue&{cityId:string;timeZone:string};
const key=({venue}:VenueDiscoveryResponse["results"][number])=>venue.id;
export function VenuePicker({sportId,country,selected,returnFocus,onCancel,onConfirm,sports,contextCityId,unlisted}:{sportId:string;country:Country;selected:VenueChoice|null;returnFocus:HTMLElement|null;onCancel:()=>void;onConfirm:(venue:VenueChoice)=>void;sports:{id:string;label:string}[];contextCityId?:string;unlisted?:{label:string;select:()=>void}}){
 const [query,setQuery]=useState(""),[area,setArea]=useState<SearchArea>({mode:"bounds",bounds:country.bounds}),[areaLabel,setAreaLabel]=useState(""),[candidate,setCandidate]=useState(selected),[map,setMap]=useState(false),[mapDraft,setMapDraft]=useState<AreaDraft|null>(null);
 const input=useMemo(()=>({sportId,query:query||undefined,area,cityId:contextCityId}),[sportId,query,area,contextCityId]);
 const result=useDiscoveryResults<typeof input,VenueDiscoveryResponse>("venues",input,key),response=result.response??result.previousResponse,venues=response?.results??[];
 const mapRef=useRef<HTMLElement>(null);
 const choose=(venue:CatalogVenue)=>{if(venue.sportIds.includes(sportId)&&venue.cityId&&venue.timeZone)setCandidate(venue as VenueChoice);};
 return <FilterDialog title={copy.chooseVenue} applyLabel={copy.confirmVenue} className="venue-picker" returnFocus={returnFocus} onCancel={onCancel} onApply={()=>{if(candidate)onConfirm(candidate);}} canApply={!!candidate&&candidate.sportIds.includes(sportId)}>
  <NameSearch label={copy.venueSearch} value={query} onApply={setQuery}/>
  {contextCityId&&<p className="text-sm">{copy.intentVenueArea}: {country.anchors.find(c=>c.id===contextCityId)?.label??contextCityId}</p>}
  <RegionPicker onSelect={region=>{setArea(regionArea(region));setAreaLabel([region.label,region.parentLabel].filter(Boolean).join(" · "));setMapDraft(null);}}/>
  {areaLabel&&<p role="status" className="text-sm">{areaLabel} <button type="button" className="sm-action-link" onClick={()=>{setArea({mode:"bounds",bounds:country.bounds});setAreaLabel("");}}>{copy.clearRegion}</button></p>}
  <button type="button" className="filter-button justify-self-start" aria-expanded={map} onClick={()=>setMap(!map)}><MapIcon size={18} aria-hidden="true"/>{copy.chooseVenueMap}</button>
  {map&&<section ref={mapRef}><AreaFilter country={country} applied={area} appliedLabel={areaLabel} draft={mapDraft} onChange={setMapDraft} canGeocode={false} venues={result.loading?[]:venues.map(({venue})=>({...venue,gameCount:null}))} selectedVenueId={candidate?.id} onSelectVenue={id=>{const venue=venues.find(v=>v.venue.id===id)?.venue;if(venue)choose(venue);}}/>{mapDraft?.center&&<button type="button" className="filter-button" onClick={()=>{setArea({mode:"radius",center:mapDraft.center!,radiusKm:mapDraft.radius});setAreaLabel(mapDraft.label);setMapDraft(null);}}>{copy.search} · {mapDraft.radius} km</button>}</section>}
  <p role="status" className="text-sm">{result.loading?copy.venuePending:candidate?`${copy.venueSelected}: ${candidate.name}`:copy.venueNoPick}</p>
  {result.error&&<div role="alert"><p>{copy.venueFailed}</p><button type="button" className="filter-button" onClick={result.retry}>{copy.search}</button></div>}
  {!result.loading&&!result.error&&!venues.length&&<div className="grid gap-2">
    <p>{copy.venueEmpty}</p>
    {unlisted?<button type="button" className="filter-button justify-self-start" onClick={unlisted.select}>{unlisted.label}</button>
      :<Link href={`/intents?sport=${sportId}`} className="underline">{copy.venueMissingAction}</Link>}
  </div>}
  <ul className="grid gap-2" aria-busy={result.loading}>{venues.map(({venue})=><li key={venue.id}><button type="button" className="venue-choice" disabled={result.loading||!!result.error} aria-pressed={candidate?.id===venue.id} onClick={()=>choose(venue)}><strong>{venue.name}</strong><span>{venue.area} · {venue.city}</span><span>{venue.sportIds.map(id=>sports.find(s=>s.id===id)?.label??id).join(" · ")}</span></button></li>)}</ul>
  {result.response?.nextCursor&&<button type="button" className="filter-button" disabled={result.loadingMore}
    onClick={result.moreError==="cursor"?result.retry:result.loadMore}>{result.moreError==="cursor"?discoveryVi.restartResults:copy.moreVenues}</button>}
  {result.moreError&&<p role="alert">{result.moreError==="cursor"?discoveryVi.pageExpired:copy.venueFailed}</p>}
 </FilterDialog>;
}
