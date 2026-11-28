import {expect} from '@playwright/test';

// Keep attribution usable while the location permission explanation is open.
// Navigate the real anchor to a stubbed external page; no provider network needed.
export async function checkLocationAttribution({page,touch,screenshot}){
 const tap=link=>touch?link.tap():link.click();
 const compact=page.locator('.maplibregl-ctrl-attrib.maplibregl-compact:not(.maplibregl-compact-show) .maplibregl-ctrl-attrib-button');
 if(await compact.isVisible())await tap(compact);
 const links=page.locator('.maplibregl-ctrl-attrib-inner a,.leaflet-control-attribution a');
 await links.first().scrollIntoViewIfNeeded();
 await expect(links.first()).toBeInViewport();
 const targets=await links.evaluateAll(items=>items.map(link=>{
  const r=link.getBoundingClientRect(),hit=document.elementFromPoint(r.x+r.width/2,r.y+r.height/2);
  return {name:link.textContent,hit:hit===link||link.contains(hit)};
 }));
 expect(targets.length).toBeGreaterThan(0);expect(targets.every(item=>item.hit)).toBe(true);
 await screenshot('attribution-denied');
 const link=links.first(),href=await link.getAttribute('href');expect(href).toMatch(/^https:\/\//);
 await page.context().route(href,route=>route.fulfill({contentType:'text/html',body:'<!doctype html><title>Attribution navigation fixture</title><h1>Attribution navigation fixture</h1>'}));
 if(await link.getAttribute('target')==='_blank'){
  const popup=page.waitForEvent('popup');await tap(link);const target=await popup;await expect(target).toHaveURL(href);await target.close();
 }else{await tap(link);await expect(page).toHaveURL(href);}
 await page.context().unroute(href);
 return targets;
}
