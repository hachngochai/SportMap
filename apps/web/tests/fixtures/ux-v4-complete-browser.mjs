import {chromium,webkit,expect} from '@playwright/test';
import {mkdir,writeFile} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import {uxV4Vi as copy} from '../../src/i18n/ux-v4-vi.ts';
import {uxV3Vi as v3} from '../../src/i18n/ux-v3-vi.ts';
import {avatarVi,avatarSharingVi} from '../../src/i18n/avatar-vi.ts';
import {deviceLocationVi as gps} from '../../src/i18n/device-location-vi.ts';
import {discoveryV2Vi as v2} from '../../src/i18n/discovery-v2-vi.ts';
import {playCell} from '../../src/modules/players/play-area.ts';

export async function checkUXV4Complete({origin,db,hostId,playerId,hostEmail,email,password}){
 expect(new URL(origin).hostname).toBe('127.0.0.1');
 const folder=fileURLToPath(new URL('../../../../.local/qa/ux-v4/completion/',import.meta.url));await mkdir(folder,{recursive:true});const report=[];
 await db.query('insert into sportmap.administrators(user_id) values($1)',[hostId]);
 await db.query("insert into sportmap.player_profiles(user_id,city_id,visible,disclose_profile,display_name,play_cell,private_area_note) values($1,'ho-chi-minh-city',true,true,'V4 Complete Host',$2,'PRIVATE HOST FIXTURE')",[hostId,playCell({lng:106.735,lat:10.805})]);
 await db.query("insert into sportmap.player_sports(user_id,sport_id) values($1,'badminton')",[hostId]);
 await db.query("insert into sportmap.games(id,sport_id,venue_id,title_vi,title_en,starts_at,open_slots,level,fee_minor,status,host_user_id) values('v4-complete-game','badminton','sample-thao-dien','Kèo nghiệm thu V4','V4 acceptance',now()+interval '1 day',3,'all',0,'open',$1)",[hostId]);
 const profile=(await db.query('select id from sportmap.player_profiles where user_id=$1',[hostId])).rows[0].id;
 for(const [engine,width,touch] of [[chromium,1440,false],[chromium,390,true],[webkit,390,true]]){
  const browser=await engine.launch(),context=await browser.newContext({baseURL:origin,viewport:{width,height:844},isMobile:touch,hasTouch:touch,reducedMotion:'reduce'});
  const page=await context.newPage(),viewer=await browser.newContext({baseURL:origin,viewport:{width,height:844},isMobile:touch,hasTouch:touch,reducedMotion:'reduce'}),peer=await viewer.newPage(),errors=[];
  for(const target of [page,peer])target.on('pageerror',e=>errors.push(e.message));
  await context.tracing.start({screenshots:true,snapshots:true,sources:true});await viewer.tracing.start({screenshots:true,snapshots:true,sources:true});
  const tag=engine.name()+'-'+width,tap=locator=>touch?locator.tap():locator.click(),visit=async(target,path)=>{await target.waitForLoadState('networkidle');await target.goto(path);};
  const login=async(target,mail,next='/account')=>{await visit(target,'/login?next='+encodeURIComponent(next));await target.locator('input[name=email]').fill(mail);await target.locator('input[name=password]').fill(password);await tap(target.locator('main button[type=submit]'));await expect(target).toHaveURL(url=>url.pathname===next);};
  const proposal=async(name,venue)=>{
   await visit(peer,'/venues/propose'+(venue?'?venue='+venue:''));if(venue)await peer.locator('select[name=proposal_kind]').selectOption('closed');
   await peer.locator('input[name=venue_name]').fill(name);await peer.locator('input[name=venue_address]').fill('Cơ sở thể thao công cộng fixture');await peer.locator('input[name=evidence_url]').fill('https://example.test/verified-facility');await peer.locator('textarea[name=proposal_note]').fill('Thông tin cơ sở cần được đối chiếu độc lập.');
   const id=await peer.locator('input[name=request_id]').inputValue();await tap(peer.getByRole('button',{name:copy.submitProposal,exact:true}));await expect(peer.getByText(copy.proposalSent,{exact:true})).toBeVisible();return id;
  };
  try{
   await login(peer,email);await visit(peer,'/admin/venues');await expect(peer.getByRole('heading',{name:'Quản trị SportMap',exact:true})).toBeVisible();await expect(peer.getByRole('heading',{name:copy.admin.title})).toHaveCount(0);
   const name='Sân nghiệm thu V4 '+tag,id=await proposal(name);
   expect((await db.query('select count(*)::int n from sportmap.venues where id=$1',['proposal-'+id])).rows[0].n).toBe(0);
   await login(page,hostEmail);await visit(page,'/admin/venues');let row=page.locator('[data-proposal-id="'+id+'"]');await expect(row).toBeVisible();await row.locator('select[name=decision]').selectOption('publish');
   const verified={note:'Đã đối chiếu cơ sở và nguồn công khai được phép sử dụng.',name,address:'Địa chỉ công cộng đã đối chiếu',city_id:'ho-chi-minh-city',lng:106.76,lat:10.82,sports:['badminton'],source_url:'https://example.test/verified-facility',licence:'permission',public_access_confirmed:false};
   await row.locator('textarea[name=review]').fill(JSON.stringify(verified));await row.locator('input[name=confirm]').check();await tap(row.getByRole('button',{name:copy.admin.save,exact:true}));await expect(row.getByRole('status')).toContainText('invalid');expect((await db.query('select status from sportmap.venue_proposals where id=$1',[id])).rows[0].status).toBe('pending');
   await row.locator('textarea[name=review]').fill(JSON.stringify({...verified,public_access_confirmed:true}));await tap(row.getByRole('button',{name:copy.admin.save,exact:true}));await expect(page).toHaveURL(/\/admin\/venues\?review=saved$/);await expect(page.getByText(copy.admin.saved,{exact:true})).toBeVisible();await expect(page.locator('[data-proposal-id="'+id+'"]')).toHaveCount(0);
   await page.reload();await expect(page.getByText(copy.admin.saved,{exact:true})).toBeVisible();expect((await db.query('select status,revision from sportmap.venue_proposals where id=$1',[id])).rows[0]).toMatchObject({status:'published',revision:1});expect((await db.query('select licence from sportmap.venue_editorial_sources where venue_id=$1',['proposal-'+id])).rows[0].licence).toBe('permission');
   await visit(peer,'/');const search=peer.getByRole('combobox',{name:copy.search,exact:true});await search.fill(name);await search.press('Enter');await tap(peer.getByRole('button',{name:'Sân chơi',exact:true}));await expect(peer.locator('[data-venue-id="proposal-'+id+'"]')).toBeVisible();await peer.reload();await expect(peer.locator('[data-venue-id="proposal-'+id+'"]')).toBeVisible();
   if(engine===webkit){
    const closed=await proposal(name,'proposal-'+id);await visit(page,'/admin/venues');row=page.locator('[data-proposal-id="'+closed+'"]');await row.locator('select[name=decision]').selectOption('closed');await row.locator('textarea[name=review]').fill(JSON.stringify({note:'Đã đối chiếu thông tin cơ sở ngừng hoạt động.'}));await row.locator('input[name=confirm]').check();await tap(row.getByRole('button',{name:copy.admin.save,exact:true}));await expect(page.getByText(copy.admin.saved,{exact:true})).toBeVisible();expect((await db.query('select is_public from sportmap.venues where id=$1',['proposal-'+id])).rows[0].is_public).toBe(false);
    await visit(peer,'/');await search.fill(name);await search.press('Enter');await tap(peer.getByRole('button',{name:'Sân chơi',exact:true}));await expect(peer.getByText(copy.venueEmpty,{exact:true})).toBeVisible();
   }
   // Browser file input -> production image processor -> real DB -> in-memory
   // Storage -> consent -> permitted organizer image, then immediate revocation.
   await visit(page,'/account/edit');await expect(page.getByText(v3.avatarIndependent,{exact:true})).toBeVisible();
   const png=await page.evaluate(()=>{const canvas=document.createElement('canvas');canvas.width=canvas.height=256;const c=canvas.getContext('2d');c.fillStyle='#126347';c.fillRect(0,0,256,256);return canvas.toDataURL('image/png').split(',')[1];});
   const editor=page.getByRole('region',{name:avatarSharingVi.title,exact:true});await editor.locator('input[type=file]').setInputFiles({name:'synthetic-avatar.png',mimeType:'image/png',buffer:Buffer.from(png,'base64')});await tap(editor.getByRole('button',{name:avatarVi.save,exact:true}));
   await expect.poll(async()=>(await db.query("select count(*)::int n from sportmap.avatar_uploads where owner_id=$1 and state='active'",[hostId])).rows[0].n).toBe(1);
   await visit(page,'/account/edit');await expect(page.getByText(avatarSharingVi.private,{exact:true})).toBeVisible();await tap(page.getByRole('button',{name:avatarSharingVi.start,exact:true}));await expect(page.getByRole('button',{name:avatarSharingVi.stop,exact:true})).toBeVisible();
   await visit(peer,'/games/v4-complete-game');const photo=peer.getByRole('link',{name:'V4 Complete Host',exact:true}).locator('img');await expect(photo).toBeVisible();await expect.poll(()=>photo.evaluate(img=>img.complete&&img.naturalWidth===256)).toBe(true);expect(await peer.content()).not.toContain('PRIVATE HOST FIXTURE');
   const image=await viewer.request.get('/api/players/avatar/'+profile+'/badminton');expect(image.status()).toBe(200);const etag=image.headers()['etag'];expect(etag).toBeTruthy();
   await page.screenshot({path:folder+tag+'-avatar-consent.png'});await peer.screenshot({path:folder+tag+'-organizer.png'});await tap(page.getByRole('button',{name:avatarSharingVi.stop,exact:true}));await expect(page.getByRole('button',{name:avatarSharingVi.start,exact:true})).toBeVisible();const revoked=await viewer.request.get('/api/players/avatar/'+profile+'/badminton',{headers:{'if-none-match':etag}});expect(revoked.status()).toBe(404);await peer.reload();await expect(peer.getByRole('link',{name:'V4 Complete Host',exact:true}).locator('img')).toHaveCount(0);
   // Native browser permission/geolocation implementation, no callback mock.
   const geo=await browser.newContext({baseURL:origin,viewport:{width:390,height:844},isMobile:true,hasTouch:true,geolocation:{longitude:106.71234567,latitude:10.81234567,accuracy:30},permissions:['geolocation']}),map=await geo.newPage(),bodies=[];
   await geo.tracing.start({screenshots:true,snapshots:true,sources:true});map.on('request',r=>{if(r.postData())bodies.push(r.postData());});await geo.route('https://tiles.openfreemap.org/**',route=>route.fulfill({json:{version:8,sources:{},layers:[]}}));
   try{
    await map.goto('/');await map.getByRole('button',{name:v3.floatingMap,exact:true}).filter({visible:true}).tap();const dialog=map.getByRole('dialog');await dialog.getByRole('button',{name:gps.locate,exact:true}).tap();await expect(dialog.getByRole('status').filter({hasText:gps.statuses.located})).toBeInViewport();await expect(dialog.getByRole('button',{name:v2.applyArea,exact:true})).toBeDisabled();
    await geo.grantPermissions([],{origin});await expect.poll(()=>map.evaluate(async()=>(await navigator.permissions.query({name:'geolocation'})).state)).toBe('denied');await dialog.getByRole('button',{name:'Hủy',exact:true}).tap();await map.getByRole('button',{name:v3.floatingMap,exact:true}).filter({visible:true}).tap();await dialog.getByRole('button',{name:gps.locate,exact:true}).tap();await expect(dialog.getByRole('status').filter({hasText:gps.statuses.denied})).toBeVisible({timeout:15000});
    await geo.grantPermissions(['geolocation'],{origin});await expect.poll(()=>map.evaluate(async()=>(await navigator.permissions.query({name:'geolocation'})).state)).toBe('granted');await dialog.getByRole('button',{name:copy.retry,exact:true}).tap();await expect(dialog.getByRole('status').filter({hasText:gps.statuses.located})).toBeVisible();expect(bodies.some(body=>body.includes('106.71234567')||body.includes('10.81234567'))).toBe(false);
   }finally{await geo.tracing.stop({path:folder+tag+'-permission-trace.zip'});await geo.close();}
   expect(errors).toEqual([]);report.push({engine:engine.name(),width,isMobile:touch,hasTouch:touch,status:'PASS',checks:['proposal UI -> admin invalid review keeps pending -> publish -> DB/provenance -> venue search/reload','non-admin cannot use review queue','last context also closes venue through UI and removes it from search','avatar upload uses production processor and DB, Storage transport in memory; consent and revoked ETag honored','native browser geolocation grant/revoke/re-grant, no callback mock, no exact GPS request'],physicalPhone:false,hosted:false});
   console.log('PASS V4 completion '+tag);
  }catch(error){await page.screenshot({path:folder+tag+'-FAILED.png'});await peer.screenshot({path:folder+tag+'-viewer-FAILED.png'});report.push({engine:engine.name(),width,status:'FAIL',error:String(error),pageErrors:errors});throw error;}
  finally{await context.tracing.stop({path:folder+tag+'-owner-trace.zip'});await viewer.tracing.stop({path:folder+tag+'-viewer-trace.zip'});await context.close();await viewer.close();await browser.close();await writeFile(folder+'results.json',JSON.stringify(report,null,2));}
 }
}
