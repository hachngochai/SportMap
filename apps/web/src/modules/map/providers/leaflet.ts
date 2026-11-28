import {venueMarkerGroups,paintVenueMarker,showVenueChoices,type VenueMarkerGroup} from "./venue-markers";
import { DomEvent, circle, circleMarker, divIcon, map as createMap, marker, polygon, rectangle, tileLayer } from "leaflet";
import type { LatLngTuple, Marker, Path } from "leaflet";
import "leaflet/dist/leaflet.css";
import { radiusRing } from "../search";
import type { Bounds, Point } from "../search";
import type { IMapProvider, MapViewState } from "./contract";
import {previewCountry} from "../country";
import {constrainMapFocus} from "../camera";
import {deviceMapPoint} from "../location-types";

const tileUrl = process.env.NEXT_PUBLIC_MAP_TILE_URL;
const attribution = '© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors';
const areaStyle = { color: "#126347", dashArray: "6 4", weight: 2, fillColor: "#17805c", fillOpacity: 0.14, interactive: false };

function coordinates(point: Point): LatLngTuple {
  return [point.lat, point.lng];
}

function extent(bounds: Bounds): [LatLngTuple, LatLngTuple] {
  return [[bounds.south, bounds.west], [bounds.north, bounds.east]];
}

export const leafletProvider: IMapProvider = {
  mount(container, initial, events) {
    if (!tileUrl) throw new Error("Leaflet requires a raster tile URL.");
    let state = initial;
    let area: Path | undefined;
    let pin: Marker | undefined;
    let self:ReturnType<typeof circleMarker>|undefined,accuracy:ReturnType<typeof circle>|undefined;
    const venueMarkers = new Map<string, { marker: Marker; button: HTMLButtonElement; group: VenueMarkerGroup }>();
    const limit=initial.countryBounds??previewCountry.bounds;
    const map = createMap(container, { minZoom: 3, maxZoom: 18, maxBounds:extent(limit),maxBoundsViscosity:1,attributionControl: true });
    // The exact self dot must stay visible when standing at a public venue.
    // Leaflet's default vector pane is underneath its venue marker pane.
    const selfPane=map.createPane("sportmapSelfLocation");
    selfPane.style.zIndex="650";selfPane.style.pointerEvents="none";
    map.zoomControl.setPosition("topright");
    map.attributionControl.setPrefix(false);

    function moveCamera(focus: MapViewState["focus"],initial=false) {
      focus=constrainMapFocus(focus,limit);
      const animate = !initial&&!window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      if ("lng" in focus) map.setView(coordinates(focus), 12, { animate });
      else map.fitBounds(extent(focus), { ...(state.fitPadding?{paddingTopLeft:[state.fitPadding.left,state.fitPadding.top] as [number,number],paddingBottomRight:[state.fitPadding.right,state.fitPadding.bottom] as [number,number]}:{padding:[24,24] as [number,number]}), maxZoom: 12, animate });
    }

    function emitBounds() {
      const bounds = map.getBounds();
      const center=map.getCenter();
      events.onCamera?.({center:{lng:center.lng,lat:center.lat},zoom:map.getZoom()});
      events.onBounds({
        west: Math.max(-180, bounds.getWest()),
        east: Math.min(180, bounds.getEast()),
        south: Math.max(-85, bounds.getSouth()),
        north: Math.min(85, bounds.getNorth()),
      });
    }

    function updateVenues() {
      const groups=venueMarkerGroups(state.venues,p=>map.latLngToContainerPoint(coordinates(p)));
      const ids = new Set(groups.map(group=>group.id));
      for (const [id, entry] of venueMarkers) {
        if (ids.has(id)) continue;
        entry.marker.remove();
        venueMarkers.delete(id);
      }
      for (const group of groups) {
        let entry = venueMarkers.get(group.id);
        if (!entry) {
          const button = document.createElement("button");
          button.type = "button";
          button.className = "venue-map-marker";
          // Leaflet also synthesizes/delegates clicks from its marker pane.
          // Its propagation guard prevents those becoming background pin taps.
          DomEvent.disableClickPropagation(button);
          const icon = divIcon({ html: button, className: "", iconSize: [44, 44], iconAnchor: [22, 22] });
          const venueMarker = marker(coordinates(group.point), { icon, keyboard: false,bubblingMouseEvents:false }).addTo(map);
          entry = { marker: venueMarker, button, group };
          const target = entry;
          button.addEventListener("click", event => {
            event.stopPropagation();
            if(target.group.venues.length===1)events.onVenue(target.group.venues[0].id);else{
              showVenueChoices(container,target.group,events.onVenue,button);
              const choices=container.querySelector<HTMLElement>(".map-venue-choices");
              if(choices){DomEvent.disableClickPropagation(choices);DomEvent.disableScrollPropagation(choices);}
            }
          });
          venueMarkers.set(group.id, entry);
        } else {
          entry.group = group;
        }
        entry.marker.setLatLng(coordinates(group.point));
        paintVenueMarker(entry.button,group,state.venueButtonLabel,state.selectedVenueId);
      }
    }

    function drawState() {
      self?.remove();accuracy?.remove();self=undefined;accuracy=undefined;
      if(state.deviceLocation){
        const fix=state.deviceLocation;
        accuracy=circle(coordinates(deviceMapPoint(fix)),{className:"device-location-accuracy",radius:fix.accuracyMeters,color:"#2563eb",weight:1,fillOpacity:0.12,interactive:false}).addTo(map);
        self=circleMarker(coordinates(deviceMapPoint(fix)),{pane:"sportmapSelfLocation",className:"device-location-point",radius:6,color:"#fff",weight:2,fillColor:"#2563eb",fillOpacity:1,interactive:false}).addTo(map);
      }
      container.style.cursor = state.canPin ? "crosshair" : "";
      area?.remove();
      area = state.areaBounds
        ? rectangle(extent(state.areaBounds), areaStyle).addTo(map)
        : state.pin
          ? polygon(radiusRing(state.pin, state.radiusKm).map(([lng, lat]) => coordinates({ lng, lat })), areaStyle).addTo(map)
          : undefined;

      if (!state.pin) {
        pin?.remove();
        pin = undefined;
      } else if (pin) {
        pin.setLatLng(coordinates(state.pin));
      } else {
        pin = marker(coordinates(state.pin), {icon:divIcon({html:'<span class="search-map-marker" aria-hidden="true"></span>',className:"",iconSize:[17,17],iconAnchor:[8.5,8.5]}),interactive:false,keyboard:false}).addTo(map);
      }
      updateVenues();
    }

    function constrainZoom(){map.setMinZoom(Math.max(3,map.getBoundsZoom(extent(limit),true)));}
    constrainZoom();
    if(initial.camera)map.setView(coordinates(initial.camera.center),initial.camera.zoom,{animate:false});
    else moveCamera(initial.focus,true);
    let hasTiles = false;
    const tiles = tileLayer(tileUrl, { attribution, maxNativeZoom: 19,noWrap:true,bounds:extent(limit) });
    tiles.on("tileload", () => {
      if (!hasTiles) events.onReady();
      hasTiles = true;
    });
    tiles.on("load", () => {
      if (!hasTiles) events.onError();
    });
    tiles.addTo(map);
    map.on("moveend", ()=>{emitBounds();updateVenues();});
    map.on("click", ({ latlng }) => {
      if (state.canPin) {
        const { lat, lng } = latlng.wrap();
        events.onPin({ lng, lat });
      }
    });

    const resize = new ResizeObserver(([entry]) => {
      if (entry.contentRect.width && entry.contentRect.height) {map.invalidateSize({ pan: false });constrainZoom();map.panInsideBounds(extent(limit),{animate:false});}
    });
    resize.observe(container);
    drawState();
    emitBounds();

    return {
      update(next) {
        if(next.venues!==state.venues)container.querySelector(".map-venue-choices")?.remove();
        const moved = next.focus !== state.focus;
        state = next;
        if (moved) moveCamera(next.focus);
        drawState();
      },
      destroy() {
        container.querySelector(".map-venue-choices")?.remove();
        resize.disconnect();
        container.style.cursor = "";
        map.remove();
      },
    };
  },
};
