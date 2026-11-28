import type { Bounds, Point } from "./search";
import type {DeviceLocation} from "./location-types";

export type LocationFailure = "outside" | "imprecise" | "unavailable";

// Only explicit search uses the rounded point; selfDeviceLocation stays client-only.
export function approximateDevicePoint(coords: Pick<GeolocationCoordinates, "longitude" | "latitude" | "accuracy">, bounds: Bounds): Point | LocationFailure {
  const {longitude,latitude,accuracy}=coords;
  if(!Number.isFinite(longitude)||!Number.isFinite(latitude)||!Number.isFinite(accuracy)||accuracy<0) return "unavailable";
  if(longitude<bounds.west||longitude>bounds.east||latitude<bounds.south||latitude>bounds.north) return "outside";
  if(accuracy>25_000) return "imprecise";
  return {lng:Math.round(longitude*100)/100,lat:Math.round(latitude*100)/100};
}

export const deviceLocationOptions: PositionOptions = {enableHighAccuracy:false,timeout:12_000,maximumAge:60_000};

export function selfDeviceLocation(coords:Pick<GeolocationCoordinates,"longitude"|"latitude"|"accuracy">,bounds:Bounds,observedAt:number):DeviceLocation|LocationFailure{
  const check=approximateDevicePoint(coords,bounds);
  if(typeof check==="string")return check;
  return {kind:"device",coordinates:{longitude:coords.longitude,latitude:coords.latitude},accuracyMeters:coords.accuracy,observedAt};
}
