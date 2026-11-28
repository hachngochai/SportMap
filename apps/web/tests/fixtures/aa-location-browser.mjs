import {areaControls} from './discovery-controls.mjs';
import {discoveryV2Vi as v2} from '../../src/i18n/discovery-v2-vi.ts';
import {chromium,webkit,devices,expect} from '@playwright/test';
import {aaVi as copy} from '../../src/i18n/aa-vi.ts';
import {deviceLocationVi as location} from '../../src/i18n/device-location-vi.ts';
import {vi} from '../../src/i18n/vi.ts';
import {mkdir,writeFile} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';

export async function checkAALocation({origin}){
 const leaflet=process.env.MAP_PROVIDER==='leaflet',selfMarker=leaflet?'.leaflet-sportmapSelfLocation-pane .device-location-point':'.maplibregl-marker.self-map-marker',searchMarker=leaflet?'.leaflet-marker-pane .search-map-marker':'.maplibregl-marker.search-map-marker';
 for(const [engine,device]of [[chromium,'Desktop Chrome'],[webkit,'iPhone 13']]){
  const browser=await engine.launch();
  try{
   const page=await browser.newPage({...devices[device],baseURL:origin});const requests=[],requestUrls=[],consoleMessages=[];
   page.on('console',message=>{consoleMessages.push(Promise.all(message.args().map(arg=>arg.jsonValue().catch(()=>null))).then(args=>JSON.stringify([message.text(),args])));});
   await page.addInitScript(()=>{
    window.__geo={mode:'ok',pending:null,calls:0};
    Object.defineProperty(navigator,'geolocation',{value:{getCurrentPosition(success,error){window.__geo.calls++;const geo=window.__geo;
     const fix={coords:{longitude:106.71234567,latitude:10.81234567,accuracy:30},timestamp:Date.now()};
     if(geo.mode==='pending'){geo.pending=()=>success(fix);return;}
     if(['denied','timeout','unavailable'].includes(geo.mode)){error({code:geo.mode==='denied'?1:geo.mode==='timeout'?3:2});return;}
     if(geo.mode==='outside')fix.coords.longitude=2.35;
     if(geo.mode==='imprecise')fix.coords.accuracy=30000;
     success(fix);
    }}});
   });
   await page.route('https://tiles.openfreemap.org/**',route=>route.fulfill({json:{version:8,sources:{},layers:[{id:'bg',type:'background',paint:{'background-color':'#eef5ef'}}]}}));
   if(leaflet&&process.env.SPORTMAP_LIVE_TILES!=='1')await page.route('https://tile.openstreetmap.org/**',route=>route.fulfill({contentType:'image/png',body:Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jIdkAAAAASUVORK5CYII=','base64')}));
   page.on('request',r=>{if(r.url().startsWith(origin)){requestUrls.push(r.url());if(r.postData())requests.push(r.postData());}});
   await page.goto('/');await expect(page.getByRole('button',{name:location.locate,exact:true})).toHaveCount(0);
   const area=areaControls(page),dialog=area.panel;await area.open();
   const locate=dialog.getByRole('button',{name:location.locate,exact:true});await expect(locate).toBeVisible();expect(await page.evaluate(()=>window.__geo.calls)).toBe(0);
   const before=requests.length;await locate.click();await expect(dialog.getByText(location.statuses.located,{exact:true})).toBeVisible();expect(requests.length).toBe(before);
   await expect(dialog.locator(selfMarker)).toHaveCount(1);await expect(dialog.locator(searchMarker)).toHaveCount(0);
   await expect(dialog.locator(selfMarker)).toBeInViewport({ratio:1});
   if(leaflet){
    await expect(dialog.locator('.device-location-accuracy')).toHaveCount(1);
    await expect.poll(()=>dialog.locator(selfMarker).evaluate(el=>{const point=el.getBoundingClientRect(),map=el.closest('.leaflet-container').getBoundingClientRect();return Math.abs(point.x+point.width/2-map.x-map.width/2)+Math.abs(point.y+point.height/2-map.y-map.height/2);})).toBeLessThan(4);
    expect(await dialog.locator('.leaflet-sportmapSelfLocation-pane').evaluate(el=>Number(getComputedStyle(el).zIndex))).toBeGreaterThan(await dialog.locator('.leaflet-marker-pane').evaluate(el=>Number(getComputedStyle(el).zIndex)));
    if(process.env.SPORTMAP_LIVE_TILES==='1')await expect.poll(()=>dialog.locator('.leaflet-tile').evaluateAll(images=>images.some(i=>i.complete&&i.naturalWidth===256))).toBe(true);
    else await expect.poll(()=>dialog.locator('.leaflet-tile').evaluateAll(images=>images.some(i=>i.complete&&i.naturalWidth>0))).toBe(true);
    for(const button of await dialog.locator('.leaflet-control-zoom a').all()){const bounds=await button.boundingBox();expect(bounds.width).toBeGreaterThanOrEqual(44);expect(bounds.height).toBeGreaterThanOrEqual(44);}
    const evidence=fileURLToPath(new URL('../../../../.local/qa/aa/after/',import.meta.url));await mkdir(evidence,{recursive:true});await page.screenshot({path:evidence+`leaflet-${device.replaceAll(' ','-')}-${process.env.SPORTMAP_LIVE_TILES==='1'?'live':'mock'}-self.png`});
   }
   if(area.desktop)await expect(dialog.getByRole('button',{name:v2.applyArea,exact:true})).toHaveCount(0);else await expect(dialog.getByRole('button',{name:v2.applyArea,exact:true})).toBeDisabled();
   await dialog.getByRole('button',{name:location.searchHere,exact:true}).click();await expect(dialog.locator(searchMarker)).toHaveCount(1);
   expect(requests.length).toBe(before);await area.apply();
   await expect.poll(()=>requests.length).toBeGreaterThan(before);
   const query=JSON.parse(requests.at(-1));expect(query.area.center).toEqual({lng:106.71,lat:10.81});
   for(const payload of requests)expect(payload).not.toMatch(/106\.71234567|10\.81234567/);
   const storage=await page.evaluate(()=>JSON.stringify({local:{...localStorage},session:{...sessionStorage},history:history.state}));expect(storage).not.toMatch(/106\.71234567|10\.81234567|accuracyMeters/);
   for(const mode of ['denied','timeout','unavailable','outside','imprecise']){
    await area.open();
    await page.evaluate(mode=>window.__geo.mode=mode,mode);await locate.click();await expect(dialog.getByText(location.statuses[mode],{exact:true})).toBeVisible();await area.cancel();
   }
   await area.open();await page.evaluate(()=>window.__geo.mode='pending');await locate.click();await area.cancel();await page.evaluate(()=>window.__geo.pending());
   await area.open();await expect(dialog.getByRole('button',{name:location.searchHere,exact:true})).toHaveCount(0);await area.cancel();
   if(leaflet){
    await page.route('https://tile.openstreetmap.org/**',route=>route.abort());await page.reload();await expect(page.locator('.discovery-toolbar').getByRole('button',{name:new RegExp('^'+v2.nearDevice)})).toBeVisible();await expect(page.locator('.discovery-results')).toHaveAttribute('aria-busy','false');const cards=page.locator('main article[id^="game-card-"]');await expect.poll(()=>cards.count()).toBeGreaterThan(0);const count=await cards.count();
    await area.open();await expect(dialog.getByText(vi.mapError,{exact:true})).toBeVisible({timeout:25000});await area.cancel();await expect(cards).toHaveCount(count);
    const evidence=fileURLToPath(new URL('../../../../.local/qa/aa/after/',import.meta.url));await writeFile(evidence+`leaflet-${device.replaceAll(' ','-')}-location.json`,JSON.stringify({provider:'leaflet',liveTiles:process.env.SPORTMAP_LIVE_TILES==='1',device,assertions:['decoded tile fixture','self marker','accuracy ring','44px controls','no implicit query','explicit coarse center','denied/timeout/unavailable/outside/imprecise','late callback ignored','GPS absent from API/storage/history','real provider tile-error leaves list usable']},null,2));
   }
   expect(JSON.stringify([requestUrls,await Promise.all(consoleMessages)])).not.toMatch(/106\.71234567|10\.81234567/);
   console.log('AA location passed: '+device+'; self/search separation, explicit coarse search, no GPS in payload/storage/URLs/browser console, failures and late callbacks');
  }finally{await browser.close();}
 }
}
