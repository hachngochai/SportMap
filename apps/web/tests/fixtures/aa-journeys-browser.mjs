import {areaControls} from './discovery-controls.mjs';
import {browserSessionCookies} from './browser-session.mjs';
import {discoveryV2Vi as v2} from '../../src/i18n/discovery-v2-vi.ts';
import {chromium,expect} from '@playwright/test';
import {mkdir,writeFile} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import {aaVi as copy} from '../../src/i18n/aa-vi.ts';
import {profileVi} from '../../src/i18n/profile-vi.ts';
import {playersVi} from '../../src/i18n/players-vi.ts';
import {vi} from '../../src/i18n/vi.ts';
import {timeDomainVi} from '../../src/i18n/time-domain-vi.ts';
import {domainCopy} from '../../src/modules/games/sport-domain.ts';
import {deviceLocationVi} from '../../src/i18n/device-location-vi.ts';
import {uxV3Vi as v3} from '../../src/i18n/ux-v3-vi.ts';

export async function checkAAJourneys({origin,hostCookie,db,hostId}){
 const browser=await chromium.launch(),journeys=[];const evidence=fileURLToPath(new URL('../../../../.local/qa/aa/after/',import.meta.url));await mkdir(evidence,{recursive:true});
 try{
  await db.query('update sportmap.player_profiles set visible=true,disclose_profile=true where user_id=$1',[hostId]);
  const page=await browser.newPage({baseURL:origin,viewport:{width:1440,height:900},reducedMotion:'reduce'});await page.context().addCookies(browserSessionCookies(hostCookie,origin));
  await page.addInitScript(()=>Object.defineProperty(navigator,'geolocation',{value:{getCurrentPosition(success){success({coords:{longitude:106.71234567,latitude:10.81234567,accuracy:30},timestamp:Date.now()});}}}));
  await page.route('https://tiles.openfreemap.org/**',route=>route.fulfill({json:{version:8,sources:{},layers:[{id:'background',type:'background',paint:{'background-color':'#eef5ef'}}]}}));
  let actions=[];const act=async(label,fn)=>{await fn();actions.push(label);};const record=(name,outcome)=>{journeys.push({name,actions:actions.length,steps:actions,outcome});actions=[];};
  await page.goto('/');
  await act('Chọn cầu lông',()=>page.getByRole('combobox',{name:vi.sportFilter,exact:true}).selectOption('badminton'));
  const toolbar=page.locator('.discovery-toolbar');
  await act('Open date picker',()=>toolbar.getByRole('button',{name:new RegExp('^'+v2.time)}).click());const dialog=page.getByRole('dialog',{name:v2.time,exact:true});
  await act('Tomorrow',()=>dialog.getByRole('combobox',{name:timeDomainVi.label,exact:true}).selectOption('tomorrow'));
  await act('Start 18:00',()=>dialog.getByLabel(timeDomainVi.start,{exact:true}).fill('18:00'));await act('End 21:00',()=>dialog.getByLabel(timeDomainVi.end,{exact:true}).fill('21:00'));await act('Apply time',()=>dialog.getByRole('button',{name:v2.applyTime,exact:true}).click());
  const area=areaControls(page);await act('Open area map',()=>area.open());await act('Search public catalog',()=>area.panel.getByRole('searchbox',{name:vi.placeSearch,exact:true}).fill('Thảo Điền'));await act('Submit catalog',()=>area.panel.getByRole('button',{name:vi.placeSubmit,exact:true}).click());await act('Choose public venue',()=>area.panel.getByRole('button',{name:/Thảo Điền/}).last().click());
  const incoming=page.waitForRequest(r=>r.url().endsWith('/api/discovery/games')&&r.postDataJSON()?.area?.mode==='radius');await act('Apply area',()=>area.apply());const query=(await incoming).postDataJSON();expect(query.time).toMatchObject({preset:'tomorrow',startMinute:1080,endMinute:1260});expect(query.area.mode).toBe('radius');record('Find tomorrow evening badminton by public venue','Query retains sport/time with scoped area Apply; no invented result availability.');
  const clearArea=page.getByRole('button',{name:v3.clearRegion,exact:true});
  await act('Clear only area',()=>clearArea.click());await expect(clearArea).toHaveCount(0);
  await act('Back',()=>page.goBack());await expect(page.getByRole('button',{name:/Thảo Điền.*3 km/})).toBeVisible();await expect(toolbar.getByRole('button',{name:new RegExp('^'+v2.time)})).toContainText('18:00–21:00');record('Area history','Applied area and time restored.');
  await page.goto('/account');await act('Sửa phần thể thao',()=>page.locator('#sports').getByRole('link',{name:profileVi.edit,exact:true}).click());await expect(page.locator('#player-profile-form')).toHaveAttribute('data-guard-ready','true');
  const card=page.getByRole('checkbox',{name:'Bi-a',exact:true}).locator('..').locator('..');await act('Chọn từ hạng B trong hệ Pool đang khai',()=>card.getByRole('combobox',{name:domainCopy.from,exact:true}).selectOption('3'));await act('Lưu hồ sơ',()=>page.getByRole('button',{name:playersVi.save,exact:true}).click());await expect(page).toHaveURL(/\/account\?profile=saved$/);record('Sửa trình độ bi-a','Lưu hạng do chủ hồ sơ chọn trong SportMap Pool v1, không quy đổi legacy.');
  await act('Ẩn hồ sơ',()=>page.getByRole('button',{name:profileVi.hideAction,exact:true}).click());await expect(page.getByText(profileVi.hidden,{exact:true})).toBeVisible();expect((await db.query('select visible from sportmap.player_profiles where user_id=$1',[hostId])).rows[0].visible).toBe(false);record('Ẩn hồ sơ','Backend xác nhận hidden.');
  await page.goto('/');await act('Mở khu vực/bản đồ',()=>area.open());await act('Về vị trí của tôi',()=>page.getByRole('button',{name:deviceLocationVi.locate,exact:true}).click());await expect(page.locator('.maplibregl-marker.self-map-marker')).toHaveCount(1);await expect(page.locator('.maplibregl-marker.search-map-marker')).toHaveCount(0);record('Xem vị trí của tôi','Marker và vòng sai số riêng, chưa áp dụng tìm quanh đây; mô phỏng quyền trình duyệt đã cấp.');
  await writeFile(evidence+'journeys-after.json',JSON.stringify({method:'Playwright Chromium 1440; một click, một thay đổi select, một lần nhập field hoặc Back = một thao tác; không tính setup, assertions, cuộn và hộp thoại quyền hệ điều hành. Dữ liệu tổng hợp local; không phải usability test.',journeys},null,2));
 }finally{await browser.close();}
}
