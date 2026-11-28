import type {Point} from "./search";

// DeviceLocation is client-only, never a request/profile/history DTO.
export type DeviceLocation={kind:"device";coordinates:{longitude:number;latitude:number};accuracyMeters:number;observedAt:number};
export type SearchCenter={kind:"search";point:Point};
export type PlayerPlayArea={kind:"play-area";cell:string};
export type PublicVenuePoint={kind:"public-venue";venueId:string;point:Point};
export function deviceSearchCenter(location:DeviceLocation):SearchCenter{
  return {kind:"search",point:{lng:Math.round(location.coordinates.longitude*100)/100,lat:Math.round(location.coordinates.latitude*100)/100}};
}
// Explicit camera projection. Device coordinates cannot structurally masquerade as a search Point.
export function deviceMapPoint(location:DeviceLocation):Point{return {lng:location.coordinates.longitude,lat:location.coordinates.latitude};}
