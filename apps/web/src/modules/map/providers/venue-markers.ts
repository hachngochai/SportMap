import type {MapVenue} from "./contract";
import type {Point} from "../search";
import {uxV3Vi as copy} from "../../../i18n/ux-v3-vi.ts";
export type VenueMarkerGroup={id:string;point:Point;venues:MapVenue[]};
// Merge projected targets until 44px hit areas cannot overlap. A cluster counts
// venues, never games; coincident venues remain selectable in the named list.
export function venueMarkerGroups(venues:readonly MapVenue[],project:(p:Point)=>{x:number;y:number}):VenueMarkerGroup[]{
 const groups=venues.slice().sort((a,b)=>a.id.localeCompare(b.id)).map(venue=>({id:venue.id,point:venue.point,venues:[venue]}));
 let changed=true;while(changed){changed=false;outer:for(let i=0;i<groups.length;i++)for(let j=i+1;j<groups.length;j++){
  const a=project(groups[i].point),b=project(groups[j].point);if(Math.hypot(a.x-b.x,a.y-b.y)>=48)continue;
  const rows=[...groups[i].venues,...groups[j].venues];groups[i]={id:"cluster:"+rows.map(v=>v.id).sort().join("|"),point:{lng:rows.reduce((s,v)=>s+v.point.lng,0)/rows.length,lat:rows.reduce((s,v)=>s+v.point.lat,0)/rows.length},venues:rows};groups.splice(j,1);changed=true;break outer;
 }}return groups;
}
export function paintVenueMarker(button:HTMLButtonElement,group:VenueMarkerGroup,label:(v:MapVenue)=>string,selected:string|null){
 button.replaceChildren();button.classList.toggle("venue-cluster",group.venues.length>1);
 const glyph=document.createElement("span");glyph.className="venue-marker-glyph";glyph.setAttribute("aria-hidden","true");
 if(group.venues.length>1)glyph.textContent=String(group.venues.length);
 else{const svg=document.createElementNS("http://www.w3.org/2000/svg","svg");svg.setAttribute("viewBox","0 0 24 24");svg.setAttribute("fill","none");svg.setAttribute("stroke","currentColor");svg.setAttribute("stroke-width","2");const path=document.createElementNS(svg.namespaceURI,"path");path.setAttribute("d","M20 10c0 6-8 12-8 12S4 16 4 10a8 8 0 1 1 16 0Z M15 10a3 3 0 1 1-6 0 3 3 0 0 1 6 0Z");svg.append(path);glyph.append(svg);}
 button.append(glyph);button.setAttribute("aria-label",group.venues.length>1?copy.cluster(group.venues.length):label(group.venues[0]));button.setAttribute("aria-pressed",String(group.venues.some(v=>v.id===selected)));
}
export function showVenueChoices(container:HTMLElement,group:VenueMarkerGroup,onVenue:(id:string)=>void,opener:HTMLButtonElement){
 container.querySelector(".map-venue-choices")?.remove();const panel=document.createElement("section");panel.className="map-venue-choices";panel.setAttribute("aria-label",copy.chooseDense);
 const heading=document.createElement("p");heading.textContent=copy.chooseDense;panel.append(heading);
 const close=document.createElement("button");close.type="button";close.textContent="×";close.setAttribute("aria-label",copy.closeVenueChoices);close.className="filter-button";const dismiss=()=>{panel.remove();opener.focus({preventScroll:true});};close.onclick=dismiss;panel.append(close);
 for(const venue of group.venues){const button=document.createElement("button");button.type="button";button.className="venue-choice";button.textContent=venue.name+" · "+venue.area;button.onclick=e=>{e.stopPropagation();onVenue(venue.id);dismiss();};panel.append(button);}
 panel.addEventListener("pointerdown",e=>e.stopPropagation());panel.addEventListener("click",e=>e.stopPropagation());panel.addEventListener("keydown",e=>{if(e.key==="Escape"){e.preventDefault();e.stopPropagation();dismiss();}});container.append(panel);(panel.querySelector(".venue-choice") as HTMLButtonElement|null)?.focus({preventScroll:true});
}
