import {browserSessionCookies} from "./browser-session.mjs";
import {chromium,expect} from '@playwright/test';
import {mkdir,writeFile} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import {discoveryV2Vi as v2} from '../../src/i18n/discovery-v2-vi.ts';
import {aaVi as copy} from '../../src/i18n/aa-vi.ts';

// Actual Chromium tab zoom via the browser API, not CSS zoom, pinch emulation,
// deviceScaleFactor, or a smaller viewport. Extension lives in an isolated test
// browser profile and never accesses a user's browser or a hosted app.
export async function checkAANativeZoom({origin,hostCookie}){
 if(new URL(origin).hostname!=='127.0.0.1')throw new Error('Native zoom fixture is local only.');
 const evidence=fileURLToPath(new URL('../../../../.local/qa/aa/after/',import.meta.url)),extension=evidence+'zoom-extension';await mkdir(extension,{recursive:true});
 await writeFile(extension+'/manifest.json',JSON.stringify({manifest_version:3,name:'SportMap local zoom QA',version:'1.0',permissions:['tabs'],background:{service_worker:'worker.js'}}));
 await writeFile(extension+'/worker.js',"chrome.runtime.onInstalled.addListener(()=>{});\n");
 const context=await chromium.launchPersistentContext('',{channel:'chromium',headless:true,viewport:{width:1440,height:900},deviceScaleFactor:1,reducedMotion:'reduce',args:[`--disable-extensions-except=${extension}`,`--load-extension=${extension}`]});
 try{
  await context.addCookies(browserSessionCookies(hostCookie,origin));
  const worker=context.serviceWorkers()[0]??await context.waitForEvent('serviceworker'),page=await context.newPage(),measurements=[],errors=[];page.on('pageerror',e=>errors.push(e.message));await page.goto(origin);
  const baseline=await page.evaluate(()=>({innerWidth,dpr:devicePixelRatio,font:getComputedStyle(document.documentElement).fontSize}));
  const zoom=await worker.evaluate(async origin=>{const tab=(await chrome.tabs.query({})).find(t=>t.url?.startsWith(origin));if(!tab)throw new Error('Local QA tab missing');await chrome.tabs.setZoom(tab.id,2);return chrome.tabs.getZoom(tab.id);},origin);expect(zoom).toBe(2);
  await expect.poll(()=>page.evaluate(()=>innerWidth)).toBe(720);expect(await page.evaluate(()=>devicePixelRatio)).toBe(2);expect(await page.evaluate(()=>getComputedStyle(document.documentElement).fontSize)).toBe(baseline.font);
  for(const theme of ['light','dark']){
   await context.addCookies([{name:'sportmap-theme',value:theme,url:origin}]);
   for(const route of ['/','/players','/account','/account/edit','/my-games','/notifications','/games/new']){
    await page.goto(origin+route);await expect(page.locator('main h1:visible')).toBeVisible();await page.waitForLoadState('networkidle');
    const row=await page.evaluate(()=>({width:innerWidth,scrollWidth:document.documentElement.scrollWidth,dpr:devicePixelRatio,font:getComputedStyle(document.documentElement).fontSize,scale:visualViewport.scale}));expect(row.scrollWidth).toBeLessThanOrEqual(row.width+1);expect(row.width).toBe(720);expect(row.dpr).toBe(2);expect(row.font).toBe(baseline.font);measurements.push({route,theme,...row});
   }
   await page.goto(origin);await page.getByRole('button',{name:new RegExp("^"+v2.time)}).click();const dialog=page.getByRole('dialog',{name:new RegExp("^"+v2.time)});await expect(dialog).toBeVisible();
   for(let n=0;n<24;n++){await page.keyboard.press('Tab');expect(await dialog.evaluate(el=>el.contains(document.activeElement))).toBe(true);}
   const footer=await dialog.locator('footer').boundingBox();expect(footer.y+footer.height).toBeLessThanOrEqual(451);
   if(theme==='light')await page.screenshot({path:evidence+'chromium-native-zoom-200-filters.png'});
   await page.keyboard.press('Escape');await expect(dialog).toHaveCount(0);
   if(process.env.SPORTMAP_V2_UI==='1'){
    const toolbar=page.locator('.discovery-toolbar');await toolbar.getByRole('combobox').selectOption('badminton');const skill=toolbar.getByRole('button',{name:v2.skill,exact:true});await skill.click();const levels=page.getByRole('dialog',{name:v2.skillTitle,exact:true});
    await levels.getByRole('button',{name:'TB−',exact:true}).scrollIntoViewIfNeeded();await expect(levels.getByRole('button',{name:'TB−',exact:true})).toBeInViewport();expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1)).toBe(true);await page.keyboard.press('Escape');await expect(skill).toBeFocused();
    await toolbar.getByRole('button',{name:v2.map,exact:true}).click();const area=page.getByRole('dialog',{name:v2.areaTitle,exact:true});await expect(area.locator('.maplibregl-map')).toHaveCount(1);const attribution=area.locator('.maplibregl-ctrl-attrib');await attribution.scrollIntoViewIfNeeded();await expect(attribution).toBeInViewport();const apply=await area.getByRole('button',{name:v2.applyArea,exact:true}).boundingBox();expect(apply.y+apply.height).toBeLessThanOrEqual(451);expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1)).toBe(true);await page.keyboard.press('Escape');await expect(area).toHaveCount(0);
   }
  }
  expect(errors).toEqual([]);await writeFile(evidence+'native-zoom.json',JSON.stringify({method:'Isolated Chromium extension chrome.tabs.setZoom(2), getZoom=2, devicePixelRatio=2, CSS viewport 1440 -> 720, root font unchanged, visualViewport.scale=1. No CSS/pinch simulation.',baseline,zoom,measurements,errors},null,2));console.log('AA native Chromium zoom 200% passed: 14 route states, light/dark, no overflow, keyboard dialog.');
 }finally{await context.close();}
}
