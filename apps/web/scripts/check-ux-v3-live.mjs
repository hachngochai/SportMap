// Run against the disposable `pnpm review:ux-v3` server, never hosted/staging.
import {readFile,mkdir,writeFile} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import {chromium,webkit,expect} from '@playwright/test';
import {uxV3Vi as v3} from '../src/i18n/ux-v3-vi.ts';
import {discoveryV2Vi as v2} from '../src/i18n/discovery-v2-vi.ts';
import {vi} from '../src/i18n/vi.ts';
import {accountVi} from '../src/i18n/account-vi.ts';
const ready=JSON.parse(await readFile(new URL('../../../.local/qa/ux-v3/review-ready.json',import.meta.url),'utf8'));
if(!ready.synthetic||ready.hosted||new URL(ready.origin).hostname!=='127.0.0.1')throw new Error('Only the local synthetic review server is allowed');
const provider=process.env.MAP_PROVIDER==='leaflet'?'leaflet':'maplibre';
const folder=fileURLToPath(new URL(`../../../.local/qa/ux-v3/live-${provider}/`,import.meta.url));await mkdir(folder,{recursive:true});const report=[];
for(const [engine,width,touch]of [[chromium,1440,false],[webkit,390,true]]){
 const browser=await engine.launch(),context=await browser.newContext({baseURL:ready.origin,viewport:{width,height:844},isMobile:touch,hasTouch:touch,reducedMotion:'reduce'}),page=await context.newPage(),errors=[],consoleErrors=[],tiles=[];
 page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>{if(m.type()==='error')consoleErrors.push(m.text());});page.on('response',r=>{if(/tiles\.openfreemap\.org\/planet\/.*(?:pbf|mvt)|tile\.openstreetmap\.org.*png/.test(r.url()))tiles.push({url:r.url(),status:r.status()});});
 await context.tracing.start({screenshots:true,snapshots:true,sources:true});
 try{
  await page.goto('/');await page.getByRole('button',{name:v3.floatingMap,exact:true}).filter({visible:true})[touch?'tap':'click']();const panel=touch?page.getByRole('dialog',{name:v2.areaTitle,exact:true}):page.locator('.discovery-map-panel');
  await panel.getByRole('searchbox',{name:vi.placeSearch,exact:true}).fill('Thảo Điền');await panel.getByRole('button',{name:vi.placeSubmit,exact:true})[touch?'tap':'click']();await panel.getByRole('list').getByRole('button',{name:/Thảo Điền/}).last()[touch?'tap':'click']();
  await expect.poll(()=>tiles.filter(r=>r.status===200).length,{timeout:40000}).toBeGreaterThan(0);await expect(panel.getByText(vi.mapError,{exact:true})).toHaveCount(0);
  await expect(panel.locator('.area-map-canvas')).toHaveAttribute('aria-busy','false',{timeout:40000});await expect(panel.getByText(vi.loadingMap,{exact:true})).toHaveCount(0);await page.waitForLoadState('networkidle');
  await page.screenshot({path:folder+engine.name()+'-live-map-light.png'});
  await panel.getByRole('button',{name:touch?'Hủy':v2.closeMap,exact:true})[touch?'tap':'click']();
  await page.goto('/settings');await page.locator('input[name="theme"][value="dark"]').check();await page.locator('form').first().getByRole('button',{name:accountVi.save,exact:true})[touch?'tap':'click']();await expect(page.locator('html')).toHaveAttribute('data-theme','dark');
  await page.goto('/');await page.getByRole('button',{name:v3.floatingMap,exact:true}).filter({visible:true})[touch?'tap':'click']();await expect(panel.locator('.venue-map-marker').first()).toBeVisible();await panel.locator('.venue-map-marker').first()[touch?'tap':'click']();if(await panel.locator('.map-venue-choices .venue-choice').count())await panel.locator('.map-venue-choices .venue-choice').first()[touch?'tap':'click']();await expect(panel.locator('.venue-map-marker[aria-pressed="true"]')).toHaveCount(1);await expect(panel.locator('.area-map-canvas')).toHaveAttribute('aria-busy','false',{timeout:40000});await page.waitForLoadState('networkidle');await page.screenshot({path:folder+engine.name()+'-live-map-dark.png'});
  await panel.getByRole('button',{name:touch?'Hủy':v2.closeMap,exact:true})[touch?'tap':'click']();await expect(page.getByRole('button',{name:v3.floatingMap,exact:true}).filter({visible:true})).toBeFocused();expect(await page.evaluate(()=>getComputedStyle(document.body).overflow)).not.toBe('hidden');expect(errors).toEqual([]);
  // Native SSR fallback exercises the disclosure and real sign-out without hydration.
  await page.goto('/login?next=%2Faccount');await page.locator('input[name="email"]').fill('host@example.test');await page.locator('input[name="password"]').fill('Local-only test password 2026!');await page.locator('main button[type="submit"]')[touch?'tap':'click']();await expect(page).toHaveURL(/\/account$/);
  const bare=await browser.newContext({baseURL:ready.origin,viewport:{width,height:844},isMobile:touch,hasTouch:touch,javaScriptEnabled:false});await bare.addCookies(await context.cookies());await bare.tracing.start({screenshots:true,snapshots:true,sources:true});
  try{const native=await bare.newPage();await native.goto('/');await native.locator('header details summary')[touch?'tap':'click']();await native.locator('header details a[href="/settings"]')[touch?'tap':'click']();await expect(native).toHaveURL(/\/settings$/);await native.locator('header details summary')[touch?'tap':'click']();await native.locator('header details a[href="/account"]')[touch?'tap':'click']();await expect(native).toHaveURL(/\/account$/);await native.locator('header details summary')[touch?'tap':'click']();await native.locator('header details form button')[touch?'tap':'click']();await expect(native).toHaveURL(url=>url.pathname==='/');await native.goto('/account');await expect(native).toHaveURL(/\/login\?next=/);}finally{await bare.tracing.stop({path:folder+engine.name()+'-no-js-menu-trace.zip'});await bare.close();}
  report.push({provider,engine:engine.name(),width,height:844,isMobile:touch,hasTouch:touch,realExternalBasemap:true,mockTiles:false,syntheticPublicVenues:true,status:'PASS',checks:['live tiles light/dark','real marker/cluster selection','focus return and body unlock','native no-JS menu settings/account/signout/protected guard'],tiles,pageErrors:errors,consoleErrors});
 }catch(error){report.push({engine:engine.name(),status:'FAIL',error:String(error),tiles,pageErrors:errors,consoleErrors});throw error;}
 finally{await context.tracing.stop({path:folder+engine.name()+'-trace.zip'});await context.close();await browser.close();await writeFile(folder+'results.json',JSON.stringify(report,null,2));}
}
