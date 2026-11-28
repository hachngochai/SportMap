import {uxV4Vi as v4} from "../../src/i18n/ux-v4-vi.ts";
import {chromium,webkit,expect} from '@playwright/test';
import {mkdir,writeFile} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import {uxV3Vi as v3} from '../../src/i18n/ux-v3-vi.ts';
import {vi} from '../../src/i18n/vi.ts';
import {playersVi} from '../../src/i18n/players-vi.ts';
import {participationVi} from '../../src/i18n/participation-vi.ts';
import {discoveryV2Vi as v2} from '../../src/i18n/discovery-v2-vi.ts';
import {defaultFilters} from '../../src/modules/map/discovery-filters.ts';
import {discoveryUrl} from '../../src/modules/map/discovery-history.ts';
import {previewCountry} from '../../src/modules/map/country.ts';

export async function checkV3Failures({origin,db,hostId,hostEmail,password,faults}){
 const folder=fileURLToPath(new URL('../../../../.local/qa/ux-v3/failures/',import.meta.url));await mkdir(folder,{recursive:true});const report=[];
 for(const engine of [chromium,webkit]){
  const browser=await engine.launch(),context=await browser.newContext({baseURL:origin,viewport:{width:390,height:844},isMobile:true,hasTouch:true,reducedMotion:'reduce'}),page=await context.newPage(),errors=[],consoleErrors=[];page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>{if(m.type()==='error')consoleErrors.push(m.text());});
  await context.tracing.start({screenshots:true,snapshots:true,sources:true});
  try{
   // Invalid bookmarked catalog version stays on the search page with its query.
   const filters={...defaultFilters(previewCountry.bounds),query:'duong do',area:{mode:'region',regionId:'vn:province:79',catalogVersion:'unavailable-version'},areaLabel:'Thành phố Hồ Chí Minh'};
   await page.goto(discoveryUrl(origin+'/',filters,'games'));await expect(page.getByRole('combobox',{name:v4.search,exact:true})).toHaveValue('duong do');await expect(page.getByText(v3.regionUnavailable,{exact:true})).toBeVisible();
   await page.goto('/');const region=page.getByRole('combobox',{name:v4.search,exact:true});
   const observed=[];let release,held;const hold=new Promise(resolve=>{held=resolve;});
   await context.route('**/api/discovery/suggestions',async route=>{
    const body=route.request().postDataJSON();observed.push(body);
    if(body==='ha noi'){const response=await route.fetch();await new Promise(resolve=>{release=resolve;held();});await route.fulfill({response}).catch(()=>{});}else await route.continue();
   });
   await region.fill('ha noi');await hold;await region.fill('ho chi minh');await expect(page.getByRole('option',{name:'Thành phố Hồ Chí Minh',exact:true})).toBeVisible();release();await expect(page.getByRole('option',{name:'Thành phố Hà Nội',exact:true})).toHaveCount(0);expect(observed).toEqual(['ha noi','ho chi minh']);await context.unroute('**/api/discovery/suggestions');
   await context.route('**/api/discovery/suggestions',route=>route.fulfill({status:503,json:{error:'unavailable'}}));await region.fill('da nang');await expect(page.getByRole('status').filter({hasText:v4.unavailable})).toBeVisible();await expect(region).toHaveValue('da nang');await context.unroute('**/api/discovery/suggestions');await region.press('Escape');

   // The real provider fails to load its external style/tiles; list/place/radius survive.
   await context.route('https://tiles.openfreemap.org/**',route=>route.abort());await context.route('https://tile.openstreetmap.org/**',route=>route.abort());
   await page.getByRole('button',{name:v3.floatingMap,exact:true}).filter({visible:true}).tap();const dialog=page.getByRole('dialog',{name:v2.areaTitle,exact:true});await expect(dialog.getByText(vi.mapError,{exact:true})).toBeVisible({timeout:25000});await dialog.getByRole('searchbox',{name:vi.placeSearch,exact:true}).fill('Thảo Điền');await dialog.getByRole('button',{name:vi.placeSubmit,exact:true}).tap();await dialog.getByRole('list').getByRole('button',{name:/Thảo Điền/}).last().tap();await dialog.getByRole('button',{name:'5 km',exact:true}).tap();await expect(dialog.getByRole('button',{name:v2.applyArea,exact:true})).toBeEnabled();await dialog.getByRole('button',{name:v2.applyArea,exact:true}).tap();await expect(dialog).toHaveCount(0);expect(await page.evaluate(()=>getComputedStyle(document.body).overflow)).not.toBe('hidden');
   await page.goto('/login?next=%2Faccount%2Fedit');await page.locator('input[name="email"]').fill(hostEmail);await page.locator('input[name="password"]').fill(password);await page.locator('main button[type="submit"]').tap();await expect(page).toHaveURL(/\/account\/edit$/);
   await page.getByRole('checkbox',{name:'Cầu lông',exact:true}).check();await page.getByRole('searchbox',{name:vi.placeSearch,exact:true}).fill('Thảo Điền');await page.getByRole('button',{name:vi.placeSubmit,exact:true}).tap();await page.getByRole('button',{name:/Thảo Điền/}).last().tap();await page.locator('textarea[name="bio"]').fill('Preserved during failed saves');
   await context.route('**/account/edit',route=>route.request().headers()['next-action']?route.abort():route.continue());
   await page.getByRole('button',{name:playersVi.save,exact:true}).tap();await expect(page.getByRole('alert').filter({hasText:v3.profileErrors.network})).toBeVisible();await expect(page.locator('textarea[name="bio"]')).toHaveValue('Preserved during failed saves');await context.unroute('**/account/edit');
   for(const [code,message]of [['08006','network'],['P0001','system']]){
    faults.v3ProfileStatus={code,message:'Synthetic fixture failure'};await page.getByRole('button',{name:playersVi.save,exact:true}).tap();await expect(page.getByRole('alert').filter({hasText:v3.profileErrors[message]})).toBeVisible();await expect(page.locator('textarea[name="bio"]')).toHaveValue('Preserved during failed saves');expect(Number((await db.query('select count(*) from sportmap.player_profiles where user_id=$1',[hostId])).rows[0].count)).toBe(0);delete faults.v3ProfileStatus;
   }
   faults.v3HostSignedOut=true;await page.getByRole('button',{name:playersVi.save,exact:true}).tap();await expect(page.getByRole('alert').filter({hasText:v3.profileErrors.session})).toBeVisible();await expect(page.locator('textarea[name="bio"]')).toHaveValue('Preserved during failed saves');delete faults.v3HostSignedOut;
   const creation=await context.newPage();creation.on('pageerror',e=>errors.push(e.message));await creation.goto('/games/new');
   if(new URL(creation.url()).pathname==='/login'){await creation.locator('input[name="email"]').fill(hostEmail);await creation.locator('input[name="password"]').fill(password);await creation.locator('main button[type="submit"]').tap();}
   await expect(creation).toHaveURL(/\/games\/new$/);await creation.locator('select[name="target_sport_id"]').selectOption('badminton');await creation.getByRole('button',{name:v3.chooseVenue,exact:true}).tap();const picker=creation.getByRole('dialog');await picker.getByRole('searchbox',{name:v3.venueSearch,exact:true}).fill('thao dien');await picker.getByRole('searchbox',{name:v3.venueSearch,exact:true}).press('Enter');await picker.locator('.venue-choice').first().tap();await picker.getByRole('button',{name:v3.confirmVenue,exact:true}).tap();
   const local=new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Ho_Chi_Minh',dateStyle:'short'}).format(new Date(Date.now()+86400000))+'T19:30';await creation.locator('input[name="local_start"]').fill(local);await creation.locator('textarea[name="description"]').fill('Creation draft survives transport failure');const gameCount=Number((await db.query('select count(*) as n from sportmap.games where host_user_id=$1',[hostId])).rows[0].n);
   await context.route('**/games/new',route=>route.request().headers()['next-action']?route.abort():route.continue());await creation.locator('#creation-form button[type="submit"]').tap();await expect(creation.getByRole('alert').filter({hasText:participationVi.create.messages.error})).toBeVisible();await expect(creation.locator('textarea[name="description"]')).toHaveValue('Creation draft survives transport failure');await expect(creation.locator('input[name="local_start"]')).toHaveValue(local);await expect(creation.locator('input[name="target_venue_id"]')).toHaveValue('sample-thao-dien');expect(Number((await db.query('select count(*) as n from sportmap.games where host_user_id=$1',[hostId])).rows[0].n)).toBe(gameCount);await context.unroute('**/games/new');await creation.close();
   expect(errors).toEqual([]);report.push({engine:engine.name(),viewport:'390x844',isMobile:true,hasTouch:true,status:'PASS',checks:['invalid region version reload preserves name and shows service/data error','region stale response cannot overwrite newer result','region 503 is distinct from empty and preserves input','real provider external style/tile failure leaves place/radius/Apply usable','UI save RPC network/system/session errors preserve draft and leave DB unchanged'],pageErrors:errors,expectedFailureConsole:consoleErrors});
   await page.screenshot({path:folder+engine.name()+'-preserved-draft.png'});
  }finally{delete faults.v3ProfileStatus;delete faults.v3HostSignedOut;await context.tracing.stop({path:folder+engine.name()+'-trace.zip'});await context.close();await browser.close();await writeFile(folder+'results.json',JSON.stringify(report,null,2));}
 }
}
