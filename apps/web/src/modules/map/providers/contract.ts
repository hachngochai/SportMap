import type { Venue } from "@/modules/games/contracts";
import type { Bounds, Point, RadiusKm } from "../search";
import type {DeviceLocation} from "../location-types";

export type MapVenue = Venue & { gameCount: number | null; sportIds?:readonly string[] };
export type MapPinTuple = readonly [id: string, lng: number, lat: number, sport: string];
export type MapPinsResponse = { pins: MapPinTuple[]; total: number; truncated: boolean };
export type MapCamera = {center:Point;zoom:number};

export type MapViewState = {
  deviceLocation?:DeviceLocation|null;
  countryBounds?: Bounds;
  camera?: MapCamera;
  focus: Bounds | Point;
  fitPadding?:{top:number;bottom:number;left:number;right:number};
  pin: Point | null;
  areaBounds?: Bounds | null;
  radiusKm: RadiusKm;
  canPin: boolean;
  venues: readonly MapVenue[];
  mapPins?: readonly MapPinTuple[];
  selectedVenueId: string | null;
  venueButtonLabel: (venue: MapVenue) => string;
};

export type MapEvents = {
  onInteract?: () => void;
  onCamera?: (camera:MapCamera) => void;
  onReady: () => void;
  onError: () => void;
  onBounds: (bounds: Bounds) => void;
  onPin: (point: Point) => void;
  onVenue: (venueId: string) => void;
};

export interface IMapProvider {
  mount(container: HTMLElement, state: MapViewState, events: MapEvents): {
    update(state: MapViewState): void;
    destroy(): void;
  };
}
