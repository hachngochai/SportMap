import {chromium,webkit,expect} from '@playwright/test';
import {deviceLocationVi as copy} from '../../src/i18n/device-location-vi.ts';
import {vi} from '../../src/i18n/vi.ts';
import {discoveryVi} from '../../src/i18n/discovery-vi.ts';
import {locationPrivacy} from '../../src/i18n/location-privacy.ts';
import { routeTestRaster } from "./map-raster-source.mjs";

async function fakeLocation(page,{permission='prompt',outcome='success',hold=false}={}) {
  await page.addInitScript(({permission,outcome,hold})=>{
    window.__geoCalls=0;
    Object.defineProperty(navigator,'permissions',{configurable:true,value:{query:async()=>({state:permission})}});
    Object.defineProperty(navigator,'geolocation',{configurable:true,value:{getCurrentPosition(success,error,options){
      window.__geoCalls++;window.__geoOptions=options;
      window.__releaseGeo=()=>outcome==='success'?success({coords:{longitude:106.71234567,latitude:10.81234567,accuracy:30},timestamp:Date.now()}):error({code:outcome==='denied'?1:3});
      if(!hold)queueMicrotask(window.__releaseGeo);
    }}});
  },{permission,outcome,hold});
}

export async function checkDeviceLocation({origin}) {
  for(const engine of [chromium,webkit]) {
    const browser=await engine.launch();
    try {
      const context=await browser.newContext({baseURL:origin,viewport:{width:390,height:844}});
      const page=await context.newPage();
      // Real MapLibre camera/controls, deterministic local raster tiles.
      await routeTestRaster(context);
      await fakeLocation(page);
      const calls=[];page.on('request',r=>{if(r.method()==='POST'&&r.url().includes('/api/discovery/'))calls.push(r);});
      await page.goto('/');await expect(page.getByRole('button',{name:copy.allow,exact:true})).toBeVisible();
      expect(await page.evaluate(()=>window.__geoCalls)).toBe(0);
      const before=calls.length;
      await page.getByRole('button',{name:copy.allow,exact:true}).click();
      await expect(page.getByRole('button',{name:vi.map,exact:true})).toHaveAttribute('aria-pressed','true');
      await expect(page.getByText(copy.statuses.located,{exact:true})).toBeVisible();
      expect(calls.length).toBe(before);
      expect(await page.evaluate(()=>window.__geoCalls)).toBe(1);
      expect(await page.evaluate(()=>window.__geoOptions.enableHighAccuracy)).toBe(false);
      await page.getByRole('button',{name:discoveryVi.searchMap,exact:true}).click();
      await expect.poll(()=>calls.length).toBeGreaterThan(before);
      const area=calls.at(-1).postDataJSON().area;
      expect(area.mode).toBe('bounds');
      expect(Math.abs((area.bounds.west+area.bounds.east)/2-106.71)).toBeLessThan(.03);
      expect(Math.abs((area.bounds.south+area.bounds.north)/2-10.81)).toBeLessThan(.03);
      expect(JSON.stringify(calls.map(r=>r.postData()))).not.toContain('106.71234567');
      expect(await page.evaluate(()=>location.href+JSON.stringify({...localStorage,...sessionStorage}))).not.toContain('106.71234567');
      await page.getByRole('link',{name:locationPrivacy.vi.title,exact:true}).click();
      await page.getByRole('link',{name:locationPrivacy.vi.back,exact:true}).click();
      await expect(page.getByRole('button',{name:vi.map,exact:true})).toHaveAttribute('aria-pressed','true');
      await expect(page.locator('.maplibregl-canvas')).toBeVisible();
      await expect(page.getByRole('button',{name:discoveryVi.searchMap,exact:true})).toHaveCount(0);
      // The browser fix never repeats just because the map/list changes or a route returns.
      await page.getByRole('button',{name:vi.list,exact:true}).click();
      await page.getByRole('button',{name:vi.map,exact:true}).click();
      expect(await page.evaluate(()=>window.__geoCalls)).toBe(1);
      // Zooming/panning can no longer reveal the world or leave the country envelope.
      const zoomOut=page.getByRole('button',{name:'Zoom out',exact:true});
      for(let i=0;i<12&&await zoomOut.isEnabled();i++)await zoomOut.click();
      await page.getByRole('button',{name:vi.scanViewport,exact:true}).click();
      await expect.poll(()=>calls.at(-1).postDataJSON().area.bounds.west).toBeGreaterThanOrEqual(101.8-0.00001);
      const confined=calls.at(-1).postDataJSON().area.bounds;
      expect(confined.east).toBeLessThanOrEqual(116.00001);expect(confined.south).toBeGreaterThanOrEqual(7.79999);expect(confined.north).toBeLessThanOrEqual(23.50001);
      // A previous radius pin must not keep searches pointed at another city.
      await page.getByRole('button',{name:vi.aroundPin,exact:true}).click();
      await page.getByRole('combobox',{name:vi.quickArea,exact:true}).selectOption('ha-noi');
      await page.getByRole('button',{name:copy.locate,exact:true}).click();
      await expect(page.getByRole('button',{name:vi.viewport,exact:true})).toHaveAttribute('aria-pressed','true');
      expect(await page.evaluate(()=>window.__geoCalls)).toBe(2);
      await context.close();

      for(const outcome of ['denied','timeout']) {
        const errorPage=await browser.newPage({baseURL:origin});await fakeLocation(errorPage,{outcome});
        await errorPage.goto('/');await errorPage.getByRole('button',{name:copy.allow,exact:true}).click();
        await expect(errorPage.getByText(copy.statuses[outcome],{exact:true})).toBeVisible();
        await expect(errorPage.getByRole('button',{name:vi.list,exact:true})).toHaveAttribute('aria-pressed','true');
        await errorPage.close();
      }
      const late=await browser.newPage({baseURL:origin});await fakeLocation(late,{hold:true});
      await late.route('https://tiles.openfreemap.org/**',route=>route.abort());
      await late.goto('/');await late.getByRole('button',{name:copy.allow,exact:true}).click();
      await late.getByRole('button',{name:vi.list,exact:true}).click();
      await late.evaluate(()=>window.__releaseGeo());
      await expect(late.getByRole('button',{name:vi.list,exact:true})).toHaveAttribute('aria-pressed','true');
      await expect(late.getByText(copy.statuses.located,{exact:true})).toHaveCount(0);await late.close();
      const granted=await browser.newPage({baseURL:origin});await fakeLocation(granted,{permission:'granted'});
      await granted.goto('/');await expect(granted.getByText(copy.statuses.located,{exact:true})).toBeVisible();
      expect(await granted.evaluate(()=>window.__geoCalls)).toBe(1);
      await expect(granted.getByRole('button',{name:vi.list,exact:true})).toHaveAttribute('aria-pressed','true');await granted.close();
      // Exercise the browser API too: a mock alone would miss Permissions-Policy blocking it.
      const native=await browser.newContext({baseURL:origin,permissions:['geolocation'],geolocation:{longitude:106.71234567,latitude:10.81234567,accuracy:30}});
      const nativePage=await native.newPage();await nativePage.route('https://tiles.openfreemap.org/**',route=>route.abort());
      const response=await nativePage.goto('/');expect(response.headers()['permissions-policy']).toContain('geolocation=(self)');
      await expect(nativePage.getByText(copy.statuses.located,{exact:true})).toBeVisible();await native.close();
      console.log('Device location passed: '+engine.name()+'; consent, coarse camera, no automatic API/storage, denied/timeout, late result ignored, prior grant');
    } finally {await browser.close();}
  }
}
