import {normalizePlaceName,placeSearchWords} from "./places.ts";
import type {CatalogVenue} from "./discovery-contract";
import type {SearchRegion} from "./search-region";
// Product names/established sport abbreviations, never inferred administrative aliases.
export const sportAliases:Readonly<Record<string,readonly string[]>>={
  badminton:["cầu lông","badminton"],
  football:["bóng đá","đá bóng","đá banh","sân banh","football","soccer","futsal"],
  basketball:["bóng rổ","basketball"],
  tennis:["quần vợt","tennis"],
  pickleball:["pickleball","pick"],
  swimming:["bơi lội","bể bơi","hồ bơi","bơi","swimming"],
  running:["chạy bộ","running"],
  cycling:["đạp xe","cycling"],
  billiards:["bi a","bi-a","bida","billiards","billiard"],
};
export function recognizedSports(query:string){
 const normalized=normalizePlaceName(query),words=placeSearchWords(query);
 return Object.entries(sportAliases).flatMap(([id,aliases])=>{
  const alias=aliases.map(normalizePlaceName).sort((a,b)=>b.length-a.length).find(value=>(" "+normalized+" ").includes(" "+value+" "));
  if(!alias)return [];const start=(" "+normalized+" ").indexOf(" "+alias+" ");const first=normalized.slice(0,start).trim().split(/\s+/).filter(Boolean).length;
  return [{id,remainder:words.filter((_,i)=>i<first||i>=first+alias.split(" ").length).join(" ")}];
 });
}
export type Suggestion=
 |{kind:"sport";id:string;label:string;remainder:string}
 |{kind:"region";region:SearchRegion}
 |{kind:"conditions";sportId:string;sportLabel:string;region:SearchRegion}
 |{kind:"venue";venue:CatalogVenue;distanceKm?:number}
 |{kind:"game";id:string;label:string;area:string};
export type SuggestionResponse={suggestions:Suggestion[];regionCoverage:number};
