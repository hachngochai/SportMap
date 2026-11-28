import {areaControls} from './discovery-controls.mjs';
import {discoveryV2Vi as v2} from '../../src/i18n/discovery-v2-vi.ts';
import {chromium,webkit,devices,expect} from '@playwright/test';
import {aaVi as copy} from '../../src/i18n/aa-vi.ts';
import {vi} from '../../src/i18n/vi.ts';
import {discoveryVi} from '../../src/i18n/discovery-vi.ts';
import {uxV3Vi} from '../../src/i18n/ux-v3-vi.ts';
import {uxV4Vi} from '../../src/i18n/ux-v4-vi.ts';

export async function checkAARadiusDiscovery({origin}){
 for(const [engine,device]of [[chromium,'Desktop Chrome'],[chromium,'Pixel 7'],[webkit,'iPhone 13']]){
  const browser=await engine.launch();let release;
  try{
   const page=await browser.newPage({...devices[device],baseURL:origin}),requests=[];
   page.on('request',r=>{if(r.method()==='POST'&&/\/api\/discovery\/(games|venues)$/.test(r.url()))requests.push(r);});
   await page.route('https://tiles.openfreemap.org/**',route=>route.abort());
   await page.route('**/api/discovery/places',route=>route.fulfill({json:{places:[{id:'city:qa-empty-area',label:'Khu vực thử không có kèo',point:{lng:108.2,lat:16.07}}]}}));
   await page.goto('/');
   const cards=page.locator("h3").filter({hasText:/^Kèo thử phân trang /}),sport=page.getByRole('combobox',{name:vi.sportFilter,exact:true});
   const area=areaControls(page),filters=area.opener,dialog=area.panel;
   async function emptyPoint(){await dialog.getByRole('searchbox',{name:vi.placeSearch,exact:true}).fill('Khu vực thử');await dialog.getByRole('button',{name:vi.placeSubmit,exact:true}).click();await dialog.getByRole('button',{name:'Khu vực thử không có kèo',exact:true}).click();}
   const clearRegion=page.getByRole('button',{name:uxV3Vi.clearRegion,exact:true});
   async function chooseCountry(){await clearRegion.click();}
   await expect(page.locator('.map-dock')).toHaveCount(0);await expect(page.getByRole('button',{name:'Danh sách',exact:true})).toHaveCount(0);
   await expect(page.getByRole('button',{name:'Làm mới',exact:true})).toHaveCount(1);
   await sport.selectOption('swimming');await expect(cards).toHaveCount(50);
   await page.getByRole('button',{name:discoveryVi.moreGames,exact:true}).click();await expect(cards).toHaveCount(57);
   const before=requests.length;
   await area.open();await expect(dialog.getByRole('button',{name:v2.applyArea,exact:true})).toBeDisabled();
   await emptyPoint();await dialog.getByRole('button',{name:'5 km',exact:true}).click();expect(requests.length).toBe(before);
   await area.cancel();await expect(cards).toHaveCount(57);expect(requests.length).toBe(before);await expect(filters).toBeFocused();
   // Opening and closing with no center cannot apply an empty radius or refetch pages.
   await area.open();await area.cancel();await expect(cards).toHaveCount(57);expect(requests.length).toBe(before);
   await area.open();await emptyPoint();await area.apply();
   await expect(page.getByRole('heading',{name:copy.empty,exact:true})).toBeVisible();expect(requests.at(-1).postDataJSON().area.mode).toBe('radius');expect(requests.at(-1).postDataJSON().cursor).toBeUndefined();
   const applied=requests.length;
   await area.open();await dialog.getByRole('button',{name:'3 km',exact:true}).click();await area.apply();expect(requests.length).toBe(applied);await expect(page.getByRole('heading',{name:copy.empty,exact:true})).toBeVisible();
   await area.open();await dialog.getByRole('button',{name:'10 km',exact:true}).click();await area.cancel();expect(requests.length).toBe(applied);
   await page.goBack();await expect(cards).toHaveCount(57);await expect(clearRegion).toHaveCount(0);
   expect(JSON.parse(new URL(page.url()).searchParams.get('filters')).query.area.mode).toBe('bounds');
   await page.goForward();await expect(page.getByRole('heading',{name:copy.empty,exact:true})).toBeVisible();
   // Closing the panel does not switch the applied radius back to a different list.
   await area.open();await area.cancel();await expect(page.getByRole('heading',{name:copy.empty,exact:true})).toBeVisible();
   await chooseCountry();await expect(cards).toHaveCount(50);await page.getByRole('button',{name:discoveryVi.moreGames,exact:true}).click();await expect(cards).toHaveCount(57);
   await cards.last().locator('..').locator('h3 a').click();await page.getByRole('link',{name:'Quay lại · Khám phá',exact:true}).click();await expect(cards).toHaveCount(57);await expect(sport).toHaveValue('swimming');
   // A late response from the old radius cannot replace the newly applied country query.
   let started,settled;const incoming=new Promise(r=>{started=r;}),finished=new Promise(r=>{settled=r;}),hold=new Promise(r=>{release=r;});
   const delay=async route=>{if(route.request().postDataJSON()?.area?.mode!=='radius')return route.continue();const response=await route.fetch();started();await hold;await route.fulfill({response}).catch(()=>{});settled();};
   await page.route('**/api/discovery/games',delay);await area.open();await emptyPoint();await area.apply();await incoming;
   await expect(page.getByText(copy.updating,{exact:true})).toBeVisible();await chooseCountry();await expect(cards).toHaveCount(50);release();await finished;await page.unroute('**/api/discovery/games',delay);await expect(cards).toHaveCount(50);
   await page.getByRole('button',{name:discoveryVi.venues,exact:true}).click();const venues=page.locator("h3").filter({hasText:/^Sân thử phân trang /});await expect(page.locator("main li.deferred-card")).toHaveCount(50);expect(await venues.count()).toBeGreaterThanOrEqual(49);
   await area.open();await expect(dialog.getByRole('combobox',{name:vi.time,exact:true})).toHaveCount(0);await expect(dialog.getByRole('combobox',{name:copy.legacyLevel,exact:true})).toHaveCount(0);await emptyPoint();await area.apply();await expect(page.getByRole('heading',{name:uxV4Vi.venueEmpty,exact:true})).toBeVisible();
   await chooseCountry();await expect(page.locator("main li.deferred-card")).toHaveCount(50);expect(await venues.count()).toBeGreaterThanOrEqual(49);await page.getByRole('button',{name:discoveryVi.moreVenues,exact:true}).click();await expect(venues).toHaveCount(57);
   await venues.last().locator('..').getByRole('button',{name:discoveryVi.gamesAtVenue,exact:true}).click();await expect(cards).toHaveCount(1);await page.getByRole('button',{name:discoveryVi.filterVenueClear,exact:true}).click();await expect(cards).toHaveCount(50);
   for(const r of requests){const area=r.postDataJSON().area;if(area.mode==='radius'){expect(area.center).toBeTruthy();expect(area.center.lng===0&&area.center.lat===0).toBe(false);}}
   expect(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth+1)).toBe(false);
   console.log('AA discovery passed: '+device+'; atomic draft/apply/cancel, null center, one refresh, history/pages/detail, stale response, venues and map failure fallback');
  }finally{release?.();await browser.close();}
 }
}
