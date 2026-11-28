import type {Bounds,Point} from "./search";

export function constrainMapFocus(focus:Bounds|Point,limit:Bounds):Bounds|Point {
  const clamp=(value:number,min:number,max:number)=>Number.isFinite(value)?Math.min(max,Math.max(min,value)):(min+max)/2;
  if("lng" in focus)return {lng:clamp(focus.lng,limit.west,limit.east),lat:clamp(focus.lat,limit.south,limit.north)};
  const west=Math.max(focus.west,limit.west),east=Math.min(focus.east,limit.east),south=Math.max(focus.south,limit.south),north=Math.min(focus.north,limit.north);
  return [west,east,south,north].every(Number.isFinite)&&west<east&&south<north?{west,east,south,north}:limit;
}
