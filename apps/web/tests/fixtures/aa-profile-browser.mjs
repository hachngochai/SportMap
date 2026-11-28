import {discoveryV2Vi as v2} from '../../src/i18n/discovery-v2-vi.ts';
import {chromium,webkit,devices,expect} from '@playwright/test';
import {profileVi as profileCopy} from '../../src/i18n/profile-vi.ts';
import {playersVi} from '../../src/i18n/players-vi.ts';
import {domainCopy,sportDomains} from '../../src/modules/games/sport-domain.ts';
import {aaVi} from '../../src/i18n/aa-vi.ts';
import {vi} from '../../src/i18n/vi.ts';
import {uiVi} from '../../src/i18n/ui-vi.ts';
import {timeDomainVi as timeCopy} from '../../src/i18n/time-domain-vi.ts';
import {localDate,addDate} from '../../src/modules/games/time-domain.ts';
import {mkdir} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import {browserSessionCookies} from './browser-session.mjs';
import {uxV3Vi as v3} from '../../src/i18n/ux-v3-vi.ts';

export async function checkAAProfileDomain({origin,hostCookie,playerCookie,db,hostId,playerId}){
 for(const [engine,device]of [[chromium,'Desktop Chrome'],[webkit,'iPhone 13']]){
  const browser=await engine.launch();
  try{
   await db.query('delete from sportmap.player_profiles where user_id in ($1,$2)',[hostId,playerId]);
   await db.exec("insert into sportmap.venue_sports(venue_id,sport_id) select 'sample-thao-dien',id from sportmap.sports on conflict do nothing");
   const context=await browser.newContext({...devices[device],baseURL:origin});
   await context.addCookies(browserSessionCookies(hostCookie,origin));
   const page=await context.newPage(),errors=[];page.on('pageerror',e=>{errors.push(e.message);console.log('AA page error',page.url(),e.message);});
   // Exercise actual Link/navigation flows after the initial document load;
   // forced page.goto reloads cancel old-document prefetch in WebKit.
   await page.goto('/account');await expect(page.getByRole('heading',{name:profileCopy.title,exact:true})).toBeVisible();await page.getByRole('link',{name:profileCopy.create,exact:true}).click();
   await expect(page.getByText(profileCopy.newPreset,{exact:true})).toBeVisible();await expect(page.getByRole('checkbox',{name:profileCopy.visible,exact:true})).toBeChecked();
   await page.getByLabel('Tên hiển thị', {exact:false}).count();
   await page.locator('input[name="nickname"]').fill('Người chơi AA thử');
   await page.locator('textarea[name="bio"]').fill('Chơi bi-a và chạy bộ, thông tin mẫu cho kiểm thử local.');
   for(const sportId of ['billiards','badminton','running']){
    const label=sportDomains.find(s=>s.id===sportId).label,checkbox=page.getByRole('checkbox',{name:label,exact:true});await checkbox.check();
    const card=checkbox.locator('..').locator('..');await card.getByRole('button',{name:domainCopy.add,exact:true}).click();
    if(sportId==='billiards'){
     await card.getByRole('combobox',{name:domainCopy.format,exact:true}).selectOption('pool-9');
     await card.getByRole('combobox',{name:domainCopy.system,exact:true}).selectOption('sportmap.pool.self');await card.getByRole('combobox',{name:domainCopy.requirement,exact:true}).selectOption('range');await card.getByRole('combobox',{name:domainCopy.from,exact:true}).selectOption('2');await card.getByRole('combobox',{name:domainCopy.to,exact:true}).selectOption('3');
    }
    if(sportId==='badminton'){await card.getByRole('combobox',{name:domainCopy.system,exact:true}).selectOption('sportmap.badminton.community');await card.getByRole('combobox',{name:domainCopy.requirement,exact:true}).selectOption('range');await card.getByRole('combobox',{name:domainCopy.from,exact:true}).selectOption('3');await card.getByRole('combobox',{name:domainCopy.to,exact:true}).selectOption('5');}
    if(sportId==='running'){await card.getByRole('spinbutton',{name:domainCopy.distance,exact:true}).fill('5');await card.getByRole('textbox',{name:domainCopy.paceMin,exact:true}).fill('5:30');await card.getByRole('textbox',{name:domainCopy.paceMax,exact:true}).fill('7:00');}
   }
   const schedule=page.locator('details').filter({has:page.locator('#profile-schedule')});
   await schedule.locator('summary').click();
   await page.locator('#profile-area select[name="city"]').selectOption('ho-chi-minh-city');
   await page.getByRole('searchbox',{name:vi.placeSearch,exact:true}).fill('Thảo Điền');await page.getByRole('button',{name:vi.placeSubmit,exact:true}).click();await page.getByRole('button',{name:/Thảo Điền/}).last().click();
   await page.getByRole('checkbox',{name:timeCopy.edit,exact:true}).check();await page.getByRole('checkbox',{name:timeCopy.flexible,exact:true}).uncheck();
   const clockStart=page.getByRole('textbox',{name:timeCopy.after,exact:true}),clockEnd=page.getByRole('textbox',{name:timeCopy.before,exact:true});
   await clockStart.fill('18:30');await clockEnd.fill('20:30');await expect(clockStart).toHaveValue('18:30');await expect(clockEnd).toHaveValue('20:30');
   const badmintonCard=page.getByRole('checkbox',{name:'Cầu lông',exact:true}).locator('..').locator('..');
   await badmintonCard.getByRole('combobox',{name:domainCopy.from,exact:true}).selectOption('5');await badmintonCard.getByRole('combobox',{name:domainCopy.to,exact:true}).selectOption('3');
   const validation=page.getByRole('alert').filter({hasText:v3.profileErrors.validation});
   await page.getByRole('button',{name:playersVi.save,exact:true}).click();await expect(validation).toBeVisible();await expect(page.locator('input[name="nickname"]')).toHaveValue('Người chơi AA thử');
   const domainError=page.locator('#profile-field-sport_domains-badminton');
   await expect(domainError).toHaveAttribute('aria-invalid','true');await expect(domainError.getByText(profileCopy.fieldErrors.sport_domains,{exact:true})).toBeVisible();
   await page.getByRole('alert').getByRole('link',{name:/Cầu lông/}).click();await expect(domainError.getByRole('combobox').first()).toBeFocused();
   await expect(page.locator('#profile-field-sport_domains-billiards')).not.toHaveAttribute('aria-invalid','true');
   await badmintonCard.getByRole('combobox',{name:domainCopy.from,exact:true}).selectOption('3');await badmintonCard.getByRole('combobox',{name:domainCopy.to,exact:true}).selectOption('5');
   // Bypass only the browser maxlength to exercise actual server validation,
   // collapsed-section reveal and an accessible error on the scalar input.
   const nickname=page.locator('input[name="nickname"]');await nickname.evaluate(input=>input.removeAttribute('maxlength'));await nickname.fill('N'.repeat(33));
   await nickname.evaluate(input=>input.closest('details').open=false);
   await page.getByRole('button',{name:playersVi.save,exact:true}).click();
   await expect(nickname).toBeVisible();await expect(nickname).toHaveValue('N'.repeat(33));await expect(nickname).toHaveAttribute('aria-invalid','true');
   await expect(nickname).toHaveAttribute('aria-describedby','profile-field-nickname-error');await expect(page.locator('#profile-field-nickname-error')).toHaveText(profileCopy.fieldErrors.nickname);
   await expect(validation).toBeFocused();await page.getByRole('alert').getByRole('link').click();await expect(nickname).toBeFocused();await expect(nickname).toBeInViewport({ratio:1});
   const errorEvidence=new URL('../../../../.local/qa/aa/after/',import.meta.url);await mkdir(errorEvidence,{recursive:true});await page.screenshot({path:fileURLToPath(new URL(`profile-field-errors-${device.replaceAll(' ','-')}.png`,errorEvidence))});
   await nickname.fill('Người chơi AA thử');await nickname.evaluate(input=>input.maxLength=32);
   await clockEnd.fill('17:00');await page.getByRole('button',{name:playersVi.save,exact:true}).click();
   await expect(page.locator('#profile-field-availability')).toHaveAttribute('aria-invalid','true');await expect(page.locator('#profile-field-availability-error')).toHaveText(profileCopy.fieldErrors.availability);
   await expect(nickname).not.toHaveAttribute('aria-invalid','true');await clockEnd.fill('20:30');
   await page.getByRole('button',{name:playersVi.save,exact:true}).click();
   try{await expect(page).toHaveURL(/\/account\?profile=saved$/);}catch(error){console.log('AA profile save diagnostic',await page.locator('[role="alert"]').allTextContents(),await page.locator('input:invalid,select:invalid').evaluateAll(inputs=>inputs.map(i=>({name:i.name,message:i.validationMessage}))),await page.locator('form#player-profile-form').evaluate(form=>[...new FormData(form)].filter(([name])=>!name.startsWith('$ACTION'))));throw error;}
   await expect(page.getByRole('heading',{name:'Người chơi AA thử',exact:true})).toBeVisible();
   const stored=(await db.query('select id,visible,disclose_profile,weekly_availability from sportmap.player_profiles where user_id=$1',[hostId])).rows[0];expect(stored.visible&&stored.disclose_profile).toBe(true);expect(stored.weekly_availability.intervals).toMatchObject([{start:1110,end:1230}]);
   const sports=(await db.query('select sport_id,sport_domains from sportmap.player_sports where user_id=$1',[hostId])).rows;expect(sports.length).toBe(3);expect(sports.find(s=>s.sport_id==='running').sport_domains[0].metrics.paceMin).toBe(330);
   if(process.env.SPORTMAP_AA_WORKER==='1'&&device==='Desktop Chrome'){
    const evidence=new URL('../../../../.local/qa/aa/after/',import.meta.url);await mkdir(evidence,{recursive:true});await page.evaluate(()=>document.fonts.ready);await page.screenshot({path:fileURLToPath(new URL('worker-profile-desktop.png',evidence))});
   }
   const viewer=await browser.newContext({...devices[device],baseURL:origin});await viewer.addCookies(browserSessionCookies(playerCookie,origin));const publicPage=await viewer.newPage();const publicResponse=await publicPage.goto('/players/'+stored.id);await expect(publicPage.getByRole('heading',{name:'Người chơi AA thử',exact:true})).toBeVisible();expect(publicResponse.headers()['cache-control']).toContain('no-store');expect(await publicPage.content()).not.toMatch(/host@example\.test|player@example\.test|SECRET HOME/);
   await publicPage.locator('nav[aria-label="Điều hướng chính"] a[href="/players"]').click();
   const finder=publicPage.locator('#player-search');
   await finder.getByRole('combobox',{name:playersVi.sport,exact:true}).selectOption('billiards');
   await finder.getByRole('button',{name:v3.floatingMap,exact:true}).click();
   const map=device==='Desktop Chrome'?finder.locator('aside.discovery-map-panel'):finder.getByRole('dialog',{name:v3.floatingMap,exact:true});
   await map.getByRole('searchbox',{name:vi.placeSearch,exact:true}).fill('Thảo Điền');
   await map.getByRole('button',{name:vi.placeSubmit,exact:true}).click();
   await map.getByRole('button',{name:/Thảo Điền/}).last().click();
   await map.getByRole('button',{name:'10 km',exact:true}).click();
   await map.getByRole('button',{name:device==='Desktop Chrome'?v3.search:aaVi.apply,exact:true}).click();
   const matchedProfile=publicPage.getByRole('heading',{name:'Người chơi AA thử',exact:true});
   await expect(matchedProfile).toBeVisible();
   await publicPage.clock.install();
   await publicPage.clock.fastForward(21000);
   await expect(matchedProfile).toBeVisible();
   await db.exec("update sportmap.player_discovery_grants set expires_at=now()-interval '1 day'");
   await publicPage.locator(`a[href="/players/${stored.id}"]`).click();await expect(publicPage.getByRole('heading',{name:'Người chơi AA thử',exact:true})).toBeVisible();
   // Unsaved input is retained if a navigation is declined.
   await page.getByRole('link',{name:profileCopy.edit,exact:true}).first().click();await expect(page.locator('#player-profile-form')).toHaveAttribute('data-guard-ready','true');await page.locator('input[name="nickname"]').fill('Chưa lưu');page.once('dialog',d=>d.dismiss());await page.getByRole('link',{name:/Trang cá nhân:/}).click();await expect(page).toHaveURL(/\/account\/edit/);await expect(page.locator('input[name="nickname"]')).toHaveValue('Chưa lưu');
   page.once('dialog',d=>d.accept());await page.getByRole('link',{name:/Trang cá nhân:/}).click();await expect(page).toHaveURL(/\/account$/);
   // A declined history traversal must not unmount/refetch the dirty editor or
   // insert sentinel entries. Test both directions and a multi-entry jump.
   await page.getByRole('link',{name:profileCopy.edit,exact:true}).first().click();await expect(page.locator('#player-profile-form')).toHaveAttribute('data-guard-ready','true');
   await page.locator('input[name="nickname"]').fill('Giữ bản nháp khi Back');
   const editorUrl=page.url(),historyLength=await page.evaluate(()=>history.length);
   const traverse=async(delta,accept)=>{
    await page.waitForLoadState('networkidle');
    const index=await page.evaluate(()=>history.state.sportmapHistory.index),prompt=page.waitForEvent('dialog');await page.evaluate(delta=>history.go(delta),delta);const modal=await prompt;expect(modal.type()).toBe('confirm');await(accept?modal.accept():modal.dismiss());
    if(!accept)await expect.poll(()=>page.evaluate(()=>history.state.sportmapHistory.index)).toBe(index);
   };
   await traverse(-1,false);await expect(page).toHaveURL(editorUrl);await expect(page.locator('input[name="nickname"]')).toHaveValue('Giữ bản nháp khi Back');expect(await page.evaluate(()=>history.length)).toBe(historyLength);
   // Add a hash-only entry: Back inside the editor is harmless, crossing the
   // route boundary still prompts once and rolls back the exact history delta.
   await page.waitForLoadState('networkidle');await page.evaluate(()=>location.hash='profile-identity');await expect(page).toHaveURL(/#profile-identity$/);
   await traverse(-2,false);await expect(page).toHaveURL(editorUrl+'#profile-identity');await expect(page.locator('input[name="nickname"]')).toHaveValue('Giữ bản nháp khi Back');
   await traverse(-2,true);await expect(page).toHaveURL(/\/account$/);
   await page.waitForLoadState('networkidle');await page.evaluate(()=>history.forward());await expect(page).toHaveURL(editorUrl);await expect(page.locator('#player-profile-form')).toHaveAttribute('data-guard-ready','true');await page.locator('input[name="nickname"]').fill('Giữ bản nháp khi Forward');
   // Forward to another route after returning to a dirty editor.
   await page.waitForLoadState('networkidle');page.once('dialog',d=>d.accept());await page.getByRole('link',{name:/Trang cá nhân:/}).click();await expect(page).toHaveURL(/\/account$/);
   await page.waitForLoadState('networkidle');await page.evaluate(()=>history.back());await expect(page).toHaveURL(editorUrl);await expect(page.locator('#player-profile-form')).toHaveAttribute('data-guard-ready','true');await page.locator('input[name="nickname"]').fill('Giữ bản nháp khi Forward');
   await traverse(1,false);await expect(page).toHaveURL(editorUrl);await expect(page.locator('input[name="nickname"]')).toHaveValue('Giữ bản nháp khi Forward');
   await traverse(1,true);await expect(page).toHaveURL(/\/account$/);
   await page.getByRole('button',{name:profileCopy.hideAction,exact:true}).click();await expect(page.getByText(profileCopy.hidden,{exact:true})).toBeVisible();await publicPage.reload();await expect(publicPage.getByRole('heading',{name:'Người chơi AA thử',exact:true})).toHaveCount(0);
   // Independent scoped pickers keep the legacy AA contract when V2 is off.
   await page.locator('nav[aria-label="Điều hướng chính"] a[href="/"]').click();await page.getByRole('combobox',{name:vi.sportFilter,exact:true}).selectOption('badminton');
   const toolbar=page.locator('.discovery-toolbar');await toolbar.getByRole('button',{name:new RegExp('^'+v2.skill)}).click();let dialog=page.getByRole('dialog',{name:v2.skillTitle,exact:true});
   await dialog.getByRole('checkbox',{name:domainCopy.heading,exact:true}).check();await dialog.getByRole('combobox',{name:domainCopy.system,exact:true}).selectOption('sportmap.badminton.community');await dialog.getByRole('combobox',{name:domainCopy.requirement,exact:true}).selectOption('range');await dialog.getByRole('button',{name:v2.applySkill,exact:true}).click();
   await toolbar.getByRole('button',{name:new RegExp('^'+v2.time)}).click();dialog=page.getByRole('dialog',{name:v2.time,exact:true});await dialog.getByRole('combobox',{name:timeCopy.label,exact:true}).selectOption('tomorrow');
   await dialog.getByRole('textbox',{name:timeCopy.start,exact:true}).fill('25:00');await dialog.getByRole('textbox',{name:timeCopy.end,exact:true}).fill('21:00');await expect(dialog.getByRole('button',{name:v2.applyTime,exact:true})).toBeDisabled();await dialog.getByRole('textbox',{name:timeCopy.start,exact:true}).fill('18:00');
   const request=page.waitForRequest(r=>r.url().endsWith('/api/discovery/games')&&!!r.postDataJSON()?.time);await dialog.getByRole('button',{name:v2.applyTime,exact:true}).click();const query=(await request).postDataJSON();expect(query.time).toMatchObject({preset:'tomorrow',startMinute:1080,endMinute:1260});expect(query.domain.assessment.systemId).toBe('sportmap.badminton.community');expect(query.level).toBeUndefined();
   const emptyResults=route=>route.fulfill({json:{results:[],hasMore:false}});await page.route('**/api/discovery/games',emptyResults);await page.getByRole('button',{name:uiVi.refresh,exact:true}).click();await expect(page.getByRole('heading',{name:aaVi.empty,exact:true})).toBeVisible();
   const loosenLevel=page.locator('.empty-action').getByRole('button',{name:v2.clearSkill});await expect(loosenLevel).toHaveCount(1);const loosened=page.waitForRequest(r=>r.url().endsWith('/api/discovery/games')&&!r.postDataJSON()?.domain);await loosenLevel.click();await loosened;await expect(loosenLevel).toHaveCount(0);await page.unroute('**/api/discovery/games',emptyResults);
   await page.getByRole('combobox',{name:vi.sportFilter,exact:true}).selectOption('tennis');await toolbar.getByRole('button',{name:new RegExp('^'+v2.skill)}).click();dialog=page.getByRole('dialog',{name:v2.skillTitle,exact:true});await expect(dialog.getByRole('checkbox',{name:domainCopy.heading,exact:true})).not.toBeChecked();await dialog.getByRole('button',{name:aaVi.cancel,exact:true}).click();
   // Every sport exposes its own fields; create one quantitative session through the real action/RPC.
   await page.locator('a[href="/games/new"]').first().click();for(const sport of sportDomains){await page.locator('select[name="target_sport_id"]').selectOption(sport.id);await expect(page.getByRole('combobox',{name:domainCopy.format,exact:true})).toBeVisible();if(sport.systems.length)await expect(page.getByRole('combobox',{name:domainCopy.system,exact:true})).toBeVisible();}
   await page.locator('select[name="target_sport_id"]').selectOption('running');
   await page.getByRole('button',{name:v3.chooseVenue,exact:true}).click();
   const venue=page.getByRole('dialog',{name:v3.chooseVenue,exact:true});
   const venueSearch=venue.getByRole('searchbox',{name:v3.venueSearch,exact:true});
   await venueSearch.fill('thao dien');
   await venueSearch.press('Enter');
   await venue.locator('.venue-choice').filter({hasText:/Thảo Điền/}).click();
   await venue.getByRole('button',{name:v3.confirmVenue,exact:true}).click();
   await expect(page.locator('input[name="target_venue_id"]')).toHaveValue('sample-thao-dien');
   const day=addDate(localDate(new Date(),'Asia/Ho_Chi_Minh'),1);
   await page.locator('input[name="local_start"]').fill(day+'T18:00');
   await page.getByRole('spinbutton',{name:domainCopy.distance,exact:true}).fill('5');
   await page.getByRole('textbox',{name:domainCopy.paceMin,exact:true}).fill('5:30');
   await page.getByRole('textbox',{name:domainCopy.paceMax,exact:true}).fill('7:00');
   await page.locator('#creation-form button[type="submit"]').click();
   await expect(page).toHaveURL(/\/games\/game-/);
   await expect(page.getByText(/Pace 5:30.*7:00\/km/)).toBeVisible();
   expect(errors).toEqual([]);expect(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth+1)).toBe(false);
   await viewer.close();console.log('AA profile/domain UI passed: '+device+'; new public save, nine sport forms, pace roundtrip, scoped search, hidden projection and unsaved navigation');
  }finally{await browser.close();}
 }
}
