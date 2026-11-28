import {browserSessionCookies} from "./browser-session.mjs";
import {chromium,expect} from '@playwright/test';
import {mkdir,writeFile} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import {discoveryV2Vi as copy} from '../../src/i18n/discovery-v2-vi.ts';
import {vi} from '../../src/i18n/vi.ts';
import {timeDomainVi} from '../../src/i18n/time-domain-vi.ts';
export async function recordDiscoveryV2({origin,hostCookie}){
 if(new URL(origin).hostname!=='127.0.0.1')throw Error('Local QA only');
 const directory=fileURLToPath(new URL('../../../../.local/qa/discovery-v2/recording/',import.meta.url));await mkdir(directory,{recursive:true});
 const browser=await chromium.launch();try{
  const context=await browser.newContext({baseURL:origin,viewport:{width:390,height:844},recordVideo:{dir:directory,size:{width:390,height:844}},reducedMotion:'reduce'});
  await context.addCookies(browserSessionCookies(hostCookie,origin));
  const page=await context.newPage(),video=page.video(),steps=[];const act=async(name,action)=>{await action();steps.push(name);await page.waitForTimeout(400);};
  await page.goto('/');await page.waitForTimeout(500);const toolbar=page.locator('.discovery-toolbar');
  await act('Chọn Cầu lông',()=>toolbar.getByRole('combobox',{name:vi.sportFilter,exact:true}).selectOption('badminton'));
  await act('Mở trình độ',()=>toolbar.getByRole('button',{name:copy.skill,exact:true}).click());let dialog=page.getByRole('dialog');
  await act('Chọn TB−',()=>dialog.getByRole('button',{name:'TB−',exact:true}).click());await act('Đến TB+',()=>dialog.getByRole('button',{name:'TB+',exact:true}).click());await act('Áp dụng trình',()=>dialog.getByRole('button',{name:copy.applySkill,exact:true}).click());
  await act('Mở ngày giờ',()=>toolbar.getByRole('button',{name:new RegExp('^'+copy.time)}).click());await act('Chọn ngày mai',()=>dialog.getByRole('combobox',{name:timeDomainVi.label,exact:true}).selectOption('tomorrow'));await act('Áp dụng ngày',()=>dialog.getByRole('button',{name:copy.applyTime,exact:true}).click());
  await act('Mở map',()=>toolbar.getByRole('button',{name:copy.map,exact:true}).click());
  // This walkthrough uses the real public style and decoded map tiles.
  // No device geolocation is requested.
  await expect(dialog.locator('.area-map-canvas')).toHaveAttribute('aria-busy','false',{timeout:30000});await expect(dialog.getByText(vi.mapError,{exact:true})).toHaveCount(0);await expect(dialog.locator('canvas')).toBeVisible();
  await page.waitForLoadState('networkidle');await page.screenshot({path:directory+'390-real-map.png'});
  await act('Tìm sân trong catalog',()=>dialog.getByRole('searchbox',{name:vi.placeSearch,exact:true}).fill('Thảo Điền'));await dialog.getByRole('button',{name:vi.placeSubmit,exact:true}).click();await act('Chọn tâm',()=>dialog.getByRole('list').getByRole('button',{name:/Thảo Điền/}).click());await act('Áp dụng vùng',()=>dialog.getByRole('button',{name:copy.applyArea,exact:true}).click());
  const card=page.locator('#game-card-v2-double h3 a');await expect(card).toBeVisible();await act('Mở chi tiết',()=>card.click());await expect(page).toHaveURL(/\/games\/v2-double/);await act('Quay lại',()=>page.getByRole('link',{name:'Quay lại · Khám phá',exact:true}).click());await expect(card).toBeVisible();
  await context.close();await video.saveAs(directory+'discovery-v2-journey.webm');await writeFile(directory+'journey.json',JSON.stringify({steps,viewport:{width:390,height:844},realTiles:true,noParticipationAction:true},null,2));console.log('PASS V2 recording and real public map tiles');
 }finally{await browser.close();}
}
