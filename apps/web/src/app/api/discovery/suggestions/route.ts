import {getDatabase} from "@/db/client";
import {readBoundedJson} from "@/modules/map/request-json";
import {normalizePlaceName,validSearchText} from "@/modules/map/places";
import {recognizedSports,sportAliases,type Suggestion} from "@/modules/map/search-suggestions";
import {suggestionCatalogQuery} from "@/modules/map/suggestion-query";
import {scopedTextSearchInput,type VenueDiscoveryInput} from "@/modules/map/discovery-input";
import {sessionLocationsEnabled,sessionLocationSchemaConfigured} from "@/config/session-locations";
import {discoveryCountryCode} from "@/modules/map/country-config";
import type {SearchRegion} from "@/modules/map/search-region";
import type {CatalogVenue} from "@/modules/map/discovery-contract";
import {discoverySource,searchVenues} from "@/modules/map/discovery-service";
import {sampleSports} from "@/modules/games/sample-games";
import {previewCountry} from "@/modules/map/country";

const headers={"Cache-Control":"no-store"};

type VenueSuggestionRow = CatalogVenue & { distanceKm?: number | null };

async function suggestionCatalog(term: string, sportId?: string, area?: VenueDiscoveryInput["area"]) {
  if (discoverySource() === "sample") {
    const venues = await searchVenues({area: area ?? {mode:"bounds",bounds:previewCountry.bounds}, query:term, sportId});
    return {
      sports:sampleSports.map(sport => ({id:sport.id,label:sport.name.vi})),
      venues:venues.results.map(row => ({...row.venue, distanceKm: row.distanceKm})), regions:[], games:[], regionCoverage:0,
    };
  }
  const db = getDatabase(), country = discoveryCountryCode();
  const hasLocationSchema = sessionLocationSchemaConfigured();
  const includeSessionLocations = await sessionLocationsEnabled();
  const [row] = await db.execute<{
    sports: {id:string;label:string}[];
    regions: SearchRegion[];
    venues: VenueSuggestionRow[];
    games: {id:string;label:string;area:string}[];
    regionCoverage: number;
  }>(suggestionCatalogQuery(country, term, sportId, includeSessionLocations, hasLocationSchema, area));
  return {
    sports: row?.sports ?? [],
    regions: row?.regions ?? [],
    venues: row?.venues ?? [],
    games: row?.games ?? [],
    regionCoverage: row?.regionCoverage ?? 0,
  };
}

export async function POST(request:Request){
 if(request.headers.get('content-type')?.split(';')[0].trim().toLowerCase()!=="application/json")return Response.json({error:"unsupported_media_type"},{status:415,headers});
 const payload=await readBoundedJson(request,2048);
 let query="",area:VenueDiscoveryInput["area"]|undefined,activeSportId:string|undefined;
 if(typeof payload==="string"){
  query=payload.trim();
  if(query.length<2||!validSearchText(query))return Response.json({error:"invalid_search"},{status:400,headers});
 }else{
  const parsed=scopedTextSearchInput.safeParse(payload);
  if(!parsed.success)return Response.json({error:"invalid_search"},{status:400,headers});
  query=parsed.data.query;area=parsed.data.area;activeSportId=parsed.data.sportId;
 }
 try{
  const recognized=recognizedSports(query),primary=recognized[0],term=primary?.remainder||query;
  const effectiveSport=primary?.id??activeSportId;
  const {sports,regions,venues,games,regionCoverage}=await suggestionCatalog(term,effectiveSport,area);
  const suggestions:Suggestion[]=[];
  for(const match of recognized){const sport=sports.find(s=>s.id===match.id);if(sport){if(match.remainder)for(const region of regions)suggestions.push({kind:"conditions",sportId:sport.id,sportLabel:sport.label,region});suggestions.push({kind:"sport",...sport,remainder:match.remainder});}}
  for(const sport of sports)if(!recognized.some(r=>r.id===sport.id)&&sportAliases[sport.id]?.some(alias=>normalizePlaceName(alias).includes(normalizePlaceName(query))))suggestions.push({kind:"sport",...sport,remainder:""});
  suggestions.push(
   ...regions.map(region=>({kind:"region" as const,region})),
   ...venues.map(({distanceKm,...venue})=>({
    kind:"venue" as const,
    venue:{...venue,photoUrl:venue.photoUrl??undefined,googleMapsCid:venue.googleMapsCid??undefined},
    ...(typeof distanceKm==="number"?{distanceKm}:{}),
   })),
   ...games.map(game=>({kind:"game" as const,...game})),
  );
  return Response.json({suggestions,regionCoverage},{headers});
 }catch{console.error('Search suggestions unavailable');return Response.json({error:"unavailable"},{status:503,headers});}
}
