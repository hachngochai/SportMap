import {venueMarkerGroups,paintVenueMarker,showVenueChoices,type VenueMarkerGroup} from "./venue-markers";
import { Map, Marker, NavigationControl, setWorkerUrl } from "maplibre-gl";
import type { GeoJSONSource } from "maplibre-gl";
import "maplibre-gl/dist/maplibre-gl.css";
import { radiusRing } from "../search";
import type { Point } from "../search";
import type { IMapProvider, MapViewState } from "./contract";
import { openFreeMapLiberty, vietnamMapStyle } from "./vietnam-style";
import {previewCountry} from "../country";
import {constrainMapFocus} from "../camera";
import {deviceMapPoint} from "../location-types";

setWorkerUrl(new URL("maplibre-gl/dist/maplibre-gl-worker.mjs", import.meta.url).toString());

const tileUrl = process.env.NEXT_PUBLIC_MAP_TILE_URL;
const styleUrl = process.env.NEXT_PUBLIC_MAP_STYLE_URL ?? openFreeMapLiberty;
const scanSource = "scan-radius";
const selfSource = "self-location";
const catalogSource = "catalog-venues";

const SPORT_PIN_COLORS: unknown[] = [
  "match",
  ["get", "sport"],
  "football", "#16a34a",
  "pickleball", "#0284c7",
  "badminton", "#ea580c",
  "billiards", "#7c3aed",
  "swimming", "#0891b2",
  "tennis", "#65a30d",
  "basketball", "#d97706",
  "running", "#e11d48",
  "cycling", "#2563eb",
  "#0f766e",
];

function coordinates(point: Point): [number, number] {
  return [point.lng, point.lat];
}

export const mapLibreProvider: IMapProvider = {
  mount(container, initial, events) {
    const limit=initial.countryBounds??previewCountry.bounds;
    const initialFocus=constrainMapFocus(initial.focus,limit);
    let state = initial;
    let hasStyle = false;
    let ready = false;
    let pinMarker: Marker | undefined;
    let selfMarker:Marker|undefined;
    let lastPinsRef: MapViewState["mapPins"] | undefined;
    const venueMarkers = new globalThis.Map<string, { marker: Marker; button: HTMLButtonElement; group: VenueMarkerGroup }>();
    const map = new Map({
      container,
      minZoom: 3,
      maxZoom: 18,
      maxBounds:[[limit.west,limit.south],[limit.east,limit.north]],
      center:initial.camera?coordinates(initial.camera.center):"lng" in initialFocus?coordinates(initialFocus):[(initialFocus.west+initialFocus.east)/2,(initialFocus.south+initialFocus.north)/2],
      zoom:initial.camera?.zoom??("lng" in initialFocus?12.5:5),
      bounds:initial.camera||"lng" in initialFocus?undefined:[[initialFocus.west,initialFocus.south],[initialFocus.east,initialFocus.north]],
      fitBoundsOptions:{padding:initial.fitPadding??24,maxZoom:12.5},
      renderWorldCopies: false,
      dragRotate: false,
      pitchWithRotate: false,
      transformStyle: !tileUrl && styleUrl === openFreeMapLiberty
        ? (_previous, next) => vietnamMapStyle(next)
        : undefined,
      style: tileUrl ? {
        version: 8,
        sources: {
          basemap: {
            type: "raster",
            tiles: [tileUrl],
            tileSize: 256,
            maxzoom: 19,
            attribution: '© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
          },
        },
        layers: [
          { id: "background", type: "background", paint: { "background-color": "#edf3ee" } },
          { id: "basemap", type: "raster", source: "basemap" },
        ],
      } : styleUrl,
    });

    function moveCamera(focus: MapViewState["focus"]) {
      focus=constrainMapFocus(focus,limit);
      const duration = window.matchMedia("(prefers-reduced-motion: reduce)").matches ? 0 : 450;
      if ("lng" in focus) {
        map.flyTo({ center: coordinates(focus), zoom: 12.5, duration });
      } else {
        const camera = map.cameraForBounds([[focus.west, focus.south], [focus.east, focus.north]], { padding: state.fitPadding??24, maxZoom: 12.5 });
        if (camera) map.easeTo({ ...camera, duration });
      }
    }

    // Constructor camera is already local: never animate from the default world view.
    map.touchZoomRotate.disableRotation();
    map.addControl(new NavigationControl({ showCompass: false }), "top-right");
    const resize = new ResizeObserver(([entry]) => {
      if (entry.contentRect.width && entry.contentRect.height) map.resize();
    });
    resize.observe(container);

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

    function updateCatalogPins(force = false) {
      const src = map.getSource<GeoJSONSource>(catalogSource);
      if (!src) return;
      if (force || state.mapPins !== lastPinsRef) {
        lastPinsRef = state.mapPins;
        const pins = state.mapPins ?? [];
        src.setData({
          type: "FeatureCollection",
          features: pins.map(([id, lng, lat, sport]) => ({
            type: "Feature",
            properties: { id, sport },
            geometry: { type: "Point", coordinates: [lng, lat] },
          })),
        });
      }
      if (map.getLayer("catalog-selected")) {
        map.setFilter("catalog-selected", ["==", ["get", "id"], state.selectedVenueId ?? ""]);
      }
    }

    function updateVenues() {
      // When GPU-clustered catalog pins are active, skip DOM venue markers so 13,000+ pins render at 60 FPS.
      const domVenues = state.mapPins ? [] : state.venues;
      const groups=venueMarkerGroups(domVenues,p=>map.project(coordinates(p)));
      const ids = new Set(groups.map(group => group.id));
      for (const [id, { marker }] of venueMarkers) {
        if (!ids.has(id)) {
          marker.remove();
          venueMarkers.delete(id);
        }
      }

      for (const group of groups) {
        let entry = venueMarkers.get(group.id);
        if (!entry) {
          const button = document.createElement("button");
          button.type = "button";
          button.className = "venue-map-marker";
          const marker = new Marker({ element: button })
            .setLngLat(coordinates(group.point))
            .addTo(map);
          entry = { marker, button, group };
          const target = entry;
          button.addEventListener("click", (event) => {
            event.stopPropagation();
            if(target.group.venues.length===1)events.onVenue(target.group.venues[0].id);else showVenueChoices(container,target.group,events.onVenue,button);
          });
          venueMarkers.set(group.id, entry);
        } else {
          entry.group = group;
        }
        entry.marker.setLngLat(coordinates(group.point));
        paintVenueMarker(entry.button,group,state.venueButtonLabel,state.selectedVenueId);
      }
    }

    function drawState() {
      const self=state.deviceLocation;
      map.getSource<GeoJSONSource>(selfSource)?.setData({type:"FeatureCollection",features:self?[{type:"Feature",properties:{},geometry:{type:"Polygon",coordinates:[radiusRing(deviceMapPoint(self),self.accuracyMeters/1000)]}}]:[]});
      if(self){
        if(!selfMarker){const dot=document.createElement("div");dot.className="self-map-marker";dot.setAttribute("aria-hidden","true");selfMarker=new Marker({element:dot}).setLngLat(coordinates(deviceMapPoint(self))).addTo(map);}
        else selfMarker.setLngLat(coordinates(deviceMapPoint(self)));
      }else{selfMarker?.remove();selfMarker=undefined;}
      map.getCanvas().style.cursor = state.canPin ? "crosshair" : "";
      const source = map.getSource<GeoJSONSource>(scanSource);
      source?.setData({
        type: "FeatureCollection",
        features: state.areaBounds
          ? [{
              type: "Feature", properties: {}, geometry: { type: "Polygon", coordinates: [[
                [state.areaBounds.west,state.areaBounds.south], [state.areaBounds.east,state.areaBounds.south],
                [state.areaBounds.east,state.areaBounds.north], [state.areaBounds.west,state.areaBounds.north],
                [state.areaBounds.west,state.areaBounds.south],
              ]] },
            }]
          : state.pin
          ? [{
              type: "Feature",
              properties: {},
              geometry: { type: "Polygon", coordinates: [radiusRing(state.pin, state.radiusKm)] },
            }]
          : [],
      });

      if (state.pin) {
        if (!pinMarker) {
          const dot = document.createElement("div");
          dot.className = "search-map-marker";
          dot.setAttribute("aria-hidden", "true");
          pinMarker = new Marker({ element: dot }).setLngLat(coordinates(state.pin)).addTo(map);
        } else {
          pinMarker.setLngLat(coordinates(state.pin));
        }
      } else {
        pinMarker?.remove();
        pinMarker = undefined;
      }
      updateCatalogPins();
      updateVenues();
    }

    // Public result markers and search/GPS overlays do not depend on every
    // basemap tile/font finishing. Recreate sources after a style restoration.
    map.on("style.load", () => {
      hasStyle = true;
      if(!map.getSource(selfSource))map.addSource(selfSource,{type:"geojson",data:{type:"FeatureCollection",features:[]}});
      if(!map.getLayer("self-accuracy"))map.addLayer({id:"self-accuracy",type:"fill",source:selfSource,paint:{"fill-color":"#2563eb","fill-opacity":0.12}});
      if(!map.getLayer("self-accuracy-edge"))map.addLayer({id:"self-accuracy-edge",type:"line",source:selfSource,paint:{"line-color":"#2563eb","line-width":1}});
      if(!map.getSource(scanSource))map.addSource(scanSource, { type: "geojson", data: { type: "FeatureCollection", features: [] } });
      if(!map.getLayer("scan-fill"))map.addLayer({
        id: "scan-fill", type: "fill", source: scanSource,
        paint: { "fill-color": "#17805c", "fill-opacity": 0.14 },
      });
      if(!map.getLayer("scan-outline"))map.addLayer({
        id: "scan-outline", type: "line", source: scanSource,
        paint: { "line-color": "#126347", "line-width": 2, "line-dasharray": [3, 2] },
      });
      if(!map.getSource(catalogSource)) {
        map.addSource(catalogSource, {
          type: "geojson",
          data: { type: "FeatureCollection", features: [] },
          cluster: true,
          clusterMaxZoom: 13,
          clusterRadius: 46,
        });
      }
      if(!map.getLayer("catalog-clusters")) {
        map.addLayer({
          id: "catalog-clusters",
          type: "circle",
          source: catalogSource,
          filter: ["has", "point_count"],
          paint: {
            "circle-color": ["step", ["get", "point_count"], "#10b981", 25, "#059669", 150, "#047857", 600, "#065f46"],
            "circle-radius": ["step", ["get", "point_count"], 16, 25, 20, 150, 24, 600, 29],
            "circle-stroke-width": 2.5,
            "circle-stroke-color": "#ffffff",
          },
        });
      }
      if(map.getStyle()?.glyphs && !map.getLayer("catalog-cluster-count")) {
        map.addLayer({
          id: "catalog-cluster-count",
          type: "symbol",
          source: catalogSource,
          filter: ["has", "point_count"],
          layout: {
            "text-field": ["get", "point_count_abbreviated"],
            "text-size": 12,
            "text-allow-overlap": true,
          },
          paint: { "text-color": "#ffffff" },
        });
      }
      if(!map.getLayer("catalog-points")) {
        map.addLayer({
          id: "catalog-points",
          type: "circle",
          source: catalogSource,
          filter: ["!", ["has", "point_count"]],
          paint: {
            "circle-color": SPORT_PIN_COLORS as never,
            "circle-radius": ["interpolate", ["linear"], ["zoom"], 10, 5, 14, 7.5, 17, 9],
            "circle-stroke-width": 2,
            "circle-stroke-color": "#ffffff",
          },
        });
      }
      if(!map.getLayer("catalog-selected")) {
        map.addLayer({
          id: "catalog-selected",
          type: "circle",
          source: catalogSource,
          filter: ["==", ["get", "id"], ""],
          paint: {
            "circle-color": "#f59e0b",
            "circle-radius": 10.5,
            "circle-stroke-width": 3,
            "circle-stroke-color": "#ffffff",
          },
        });
      }
      updateCatalogPins(true);
      drawState();
      emitBounds();
    });
    map.on("sourcedata", (event) => {
      const sourceType = map.getSource(event.sourceId)?.type;
      if (!ready && (sourceType === "vector" || sourceType === "raster") && event.tile?.state === "loaded") {
        ready = true;
        events.onReady();
      }
    });
    map.on("moveend", ()=>{emitBounds();updateVenues();});
    for (const layerId of ["catalog-clusters", "catalog-points"]) {
      map.on("mouseenter", layerId, () => { map.getCanvas().style.cursor = "pointer"; });
      map.on("mouseleave", layerId, () => { map.getCanvas().style.cursor = state.canPin ? "crosshair" : ""; });
    }
    map.on("click", (event) => {
      const layers = ["catalog-points", "catalog-clusters"].filter((id) => map.getLayer(id));
      if (layers.length) {
        const hit = map.queryRenderedFeatures(event.point, { layers })[0];
        if (hit) {
          if (hit.layer.id === "catalog-points") {
            const venueId = typeof hit.properties?.id === "string" ? hit.properties.id : null;
            if (venueId) events.onVenue(venueId);
            return;
          }
          if (hit.layer.id === "catalog-clusters") {
            const clusterId = Number(hit.properties?.cluster_id);
            const src = map.getSource<GeoJSONSource>(catalogSource);
            if (src && Number.isFinite(clusterId) && hit.geometry.type === "Point") {
              const coords = hit.geometry.coordinates as [number, number];
              void src.getClusterExpansionZoom(clusterId).then((zoom) => {
                const duration = window.matchMedia("(prefers-reduced-motion: reduce)").matches ? 0 : 380;
                map.easeTo({ center: coords, zoom: Math.min(16, zoom + 0.5), duration });
              }).catch(() => {});
            }
            return;
          }
        }
      }
      if (state.canPin) {
        const { lng, lat } = event.lngLat.wrap();
        events.onPin({ lng, lat });
      }
    });
    // Once the style is available, tiles and fonts can fail independently.
    // The canvas times out if none of the basemap tiles render.
    map.on("error", () => { if (!hasStyle && !ready) events.onError(); });
    // DOM markers can render even before style metadata or slow tiles arrive.
    // GeoJSON sources are attached on style.load and receive the same state.
    drawState();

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
        pinMarker?.remove();
        selfMarker?.remove();
        for (const { marker } of venueMarkers.values()) marker.remove();
        map.remove();
      },
    };
  },
};
