import assert from 'node:assert/strict';
import {test,before,after} from 'node:test';
import {randomUUID} from 'node:crypto';
import {readFile} from 'node:fs/promises';
import {PgDialect} from 'drizzle-orm/pg-core';
import {initializeDatabase,newDatabase} from './fixtures/db.mjs';
import {recognizedSports} from '../src/modules/map/search-suggestions.ts';
import {regionSuggestionsQuery,venueSuggestionsQuery,gameSuggestionsQuery,suggestionCatalogQuery,regionCatalogQuery} from '../src/modules/map/suggestion-query.ts';
import {countryConfigQuery} from '../src/config/country-flags-query.ts';
import {formatGameTime} from '../src/i18n/game-time.ts';
import {defaultFilters,venueQuery} from '../src/modules/map/discovery-filters.ts';
import {discoveryScope} from '../src/modules/map/discovery-cursor.ts';
import {signInDestination} from '../src/modules/auth/destination.ts';
import {playCell} from '../src/modules/players/play-area.ts';
const db=newDatabase(),dialect=new PgDialect(),host=randomUUID(),viewer=randomUUID(),admin=randomUUID(),blocked=randomUUID();
const query=async value=>{const {sql,params}=dialect.sqlToQuery(value);return (await db.query(sql,params)).rows;};
const actor=async(id,run)=>{await db.exec(`begin;set local role authenticated;select set_config('request.jwt.claim.sub','${id}',true);`);try{const result=await run();await db.exec('commit');return result;}catch(error){await db.exec('rollback');throw error;}};
before(async()=>{await initializeDatabase(db);await db.exec('update sportmap.aa_capability set ready=true,profile_policy=true,search_ready=true');for(const id of [host,viewer,admin,blocked])await db.query("insert into auth.users(id,email,email_confirmed_at) values($1,'v4@example.test',now())",[id]);await db.query('insert into sportmap.administrators(user_id) values($1)',[admin]);
 await db.query("insert into sportmap.player_profiles(user_id,city_id,visible,disclose_profile,display_name,private_area_note,play_cell) values($1,'ho-chi-minh-city',true,true,'V4 Host','NEVER PUBLIC',$2)",[host,playCell({lng:106.73,lat:10.80})]);await db.query("insert into sportmap.player_sports(user_id,sport_id) values($1,'badminton')",[host]);await db.query("insert into sportmap.games(id,sport_id,venue_id,title_vi,title_en,starts_at,open_slots,level,fee_minor,status,host_user_id) values('v4-host-game','badminton','sample-thao-dien','Kèo V4 chủ sân','V4 host',now()+interval '1 day',3,'all',0,'open',$1)",[host]);});
after(()=>db.close());
test('V4 recognizes only explicit sport aliases, keeps remainder and never invents an old district',()=>{
 assert.deepEqual(recognizedSports('  CẦU LÔNG   Thủ Đức '),[{id:'badminton',remainder:'thu duc'}]);assert.deepEqual(recognizedSports('THU DUC'),[]);assert.deepEqual(recognizedSports('đạp xe Đà Nẵng'),[{id:'cycling',remainder:'da nang'}]);assert.deepEqual(recognizedSports('footballer'),[]);assert.equal(signInDestination('/venues/propose?venue=sample-thao-dien'),'/venues/propose?venue=sample-thao-dien');assert.equal(signInDestination('/venues/propose?venue=//evil'),'/my-games');
});
test('V4 suggestions query the catalog before LIMIT, disambiguate parent and include a venue with no game',async()=>{
 await db.exec(`insert into sportmap.search_regions(id,country_code,kind,label,catalog_version,source_url,geometry) values('vn:province:11','VN','province','Tỉnh Mẫu','v4-fixture','https://example.test/source',extensions.st_multi(extensions.st_makeenvelope(106,10,107,11,4326)));insert into sportmap.search_regions(id,country_code,kind,parent_id,label,catalog_version,source_url,geometry) values('vn:commune:11001','VN','commune','vn:province:11','Phường Thủ Đức','v4-fixture','https://example.test/source',extensions.st_multi(extensions.st_makeenvelope(106,10,107,11,4326)));insert into sportmap.venues(id,city_id,name,area,point,is_public) select 'v4-no-game','ho-chi-minh-city','Sân Đỗ chưa có kèo','Thủ Đức',point,true from sportmap.venues where id='sample-thao-dien';insert into sportmap.venue_sports values('v4-no-game','badminton');set role sportmap_discovery_reader;`);
 try{const regions=await query(regionSuggestionsQuery('VN','thu duc'));assert.equal(regions[0].parentLabel,'Tỉnh Mẫu');assert.equal(regions[0].catalogVersion,'v4-fixture');const venues=await query(venueSuggestionsQuery('VN','san do','badminton'));assert.equal(venues[0].id,'v4-no-game');assert.equal((await query(venueSuggestionsQuery('VN','san do','football'))).length,0);assert.equal((await query(gameSuggestionsQuery('VN','V4')))[0].id,'v4-host-game');
  const [combined]=await query(suggestionCatalogQuery('VN','thu duc','badminton',false,false));
  assert.ok(combined.sports.length>0);assert.equal(combined.regions[0].parentLabel,'Tỉnh Mẫu');assert.ok(combined.venues.some(v=>v.id==='v4-no-game'));assert.ok(combined.regionCoverage>=2);
  const [regionBatch]=await query(regionCatalogQuery('VN','thu duc',12));
  assert.equal(regionBatch.regions[0].id,'vn:commune:11001');assert.equal(regionBatch.count,combined.regionCoverage);
  const [config]=await query(countryConfigQuery('VN',{wantGroups:true,wantGroupPhotos:true,wantSessionEmail:true,wantSessionLocations:true,wantAa:true,wantSearchV2:true}));
  assert.equal(config.aaCapability?.ready,true);assert.equal(config.searchCapability?.ready,true);assert.equal(typeof config.gameCreationEnabled,'boolean');
 }finally{await db.exec('reset role');}
 const filters={...defaultFilters({west:101.8,east:116,south:7.8,north:23.5}),venue:{id:'v4-no-game'},sportId:'badminton',hours:'24',level:'competitive'};const v=venueQuery(filters);assert.equal(v.venueId,'v4-no-game');assert.equal(v.hours,undefined);assert.equal(v.level,undefined);assert.notEqual(discoveryScope('venues','VN',v),discoveryScope('venues','VN',{...v,venueId:'other'}));
 assert.notEqual(formatGameTime('2026-11-23T12:00:00Z','Asia/Ho_Chi_Minh'),formatGameTime('2026-11-23T12:00:00Z','UTC'));
});
test("region suggestions keep exact names and aliases ahead of partial words and preserve their parent", async () => {
  await db.exec(`insert into sportmap.search_regions(id,country_code,kind,label,aliases,catalog_version,source_url,geometry)
    select 'vn:province:12','VN','province','Tỉnh Khác','[]',catalog_version,source_url,geometry
    from sportmap.search_regions where id='vn:province:11';
    insert into sportmap.search_regions(id,country_code,kind,parent_id,label,aliases,catalog_version,source_url,geometry)
    select 'vn:commune:120'||lpad(n::text,2,'0'),'VN','commune',p.parent,p.label,p.aliases::jsonb,'v4-fixture',source_url,geometry
      from sportmap.search_regions cross join (values
        (1,'vn:province:11','Phường Tân Phú','["Khu cũ Tân Phú"]'),
        (2,'vn:province:12','Phường Tân Phú','["Khu cũ Tân Phú"]'),
        (3,'vn:province:11','Phường Tân An','["Khu cũ Tân Phú mở rộng"]')
      ) p(n,parent,label,aliases) where id='vn:province:11';
    set role sportmap_discovery_reader;`);
  try {
    for (const name of ["Phường Tân Phú", "KHU CŨ TÂN PHÚ"]) {
      const results = await query(regionSuggestionsQuery("VN", name, 2));
      assert.deepEqual(results.map(({ id, parentLabel }) => [id, parentLabel]), [
        ["vn:commune:12001", "Tỉnh Mẫu"], ["vn:commune:12002", "Tỉnh Khác"],
      ]);
    }
  } finally { await db.exec("reset role"); }
});
test('V4 organizer context reveals only consented current profile, hides blocked/hidden and returns no auth ID',async()=>{
 const read=()=>db.query("select public.sportmap_game_view_context('v4-host-game',false) as context").then(r=>r.rows[0].context);
 const visible=await actor(viewer,read);assert.equal(visible.organizer.name,'V4 Host');assert.match(visible.organizer.href,/^\/players\//);const json=JSON.stringify(visible);assert.ok(!json.includes(host)&&!json.includes('NEVER PUBLIC'));assert.equal(visible.isHost,false);
 await db.query("insert into sportmap.player_invites(sender_id,recipient_id,sport_id,status) values($1,$2,'badminton','blocked')",[viewer,host]);assert.equal((await actor(viewer,read)).organizer.status,'private');await db.query('delete from sportmap.player_invites where sender_id=$1',[viewer]);
 await db.query('update sportmap.player_profiles set visible=false where user_id=$1',[host]);assert.equal((await actor(viewer,read)).organizer.status,'private');assert.equal((await actor(host,read)).organizer.href,'/account');await db.query('update sportmap.player_profiles set visible=true where user_id=$1',[host]);
 await db.exec('set role anon');try{await assert.rejects(read,/permission denied/);}finally{await db.exec('reset role');}
 await db.exec('set role sportmap_discovery_reader');try{const facts=(await db.query("select sportmap.public_game_facts('v4-host-game') as facts")).rows[0].facts;assert.equal(facts.has_host,true);assert.ok(facts.address);assert.ok(!JSON.stringify(facts).includes(host));}finally{await db.exec('reset role');}
});
test('V4 proposal is private, idempotent and cannot publish without verified admin review',async()=>{
 const id=randomUUID(),proposal=()=>db.query("select public.sportmap_propose_venue($1,'new',null,'Sân thử V4','Địa chỉ cơ sở công cộng','https://example.test/proof','Cần kiểm tra sân thể thao công cộng') as result",[id]).then(r=>r.rows[0].result);
 assert.equal(await actor(viewer,proposal),'saved');assert.equal(await actor(viewer,proposal),'saved');assert.equal((await db.query('select count(*)::int n from sportmap.venues where id=$1',['proposal-'+id])).rows[0].n,0);
 assert.equal(await actor(viewer,()=>db.query('select public.sportmap_venue_proposal_queue(null) as queue').then(r=>r.rows[0].queue)),null);
 assert.equal((await actor(admin,()=>db.query('select public.sportmap_venue_proposal_queue(null) as queue').then(r=>r.rows[0].queue)))[0].id,id);
 await actor(viewer,()=>assert.rejects(()=>db.query('select * from sportmap.venue_proposals'),/permission denied/));
 const payload={note:'Đã kiểm tra cơ sở và nguồn được phép sử dụng',name:'Sân xác minh V4',address:'Khu công cộng thử nghiệm',city_id:'ho-chi-minh-city',lng:106.76,lat:10.82,sports:['badminton'],source_url:'https://example.test/proof',licence:'permission',public_access_confirmed:true};
 const review=(who,revision,decision,data)=>actor(who,()=>db.query('select public.sportmap_review_venue_proposal($1,$2,$3,$4::jsonb) as result',[id,revision,decision,JSON.stringify(data)]).then(r=>r.rows[0].result));
 assert.equal(await review(viewer,0,'publish',payload),'forbidden');assert.equal(await review(admin,0,'publish',{...payload,public_access_confirmed:false}),'invalid');assert.equal(await review(admin,0,'publish',{...payload,sports:['fake-sport']}),'invalid');assert.equal(await review(admin,0,'publish',payload),'saved');assert.equal(await review(admin,0,'publish',payload),'stale');
 const source=(await db.query('select licence,proposal_id from sportmap.venue_editorial_sources where venue_id=$1',['proposal-'+id])).rows[0];assert.equal(source.proposal_id,id);assert.equal(source.licence,'permission');
});
test('V4 reviewer rejects duplicate or incompatible changes atomically; published records remain intact',async()=>{
 const id=randomUUID();await actor(viewer,()=>db.query("select public.sportmap_propose_venue($1,'new',null,'Sân trùng mẫu','Khu thử công cộng','https://example.test/proof','Đề xuất sân cần đối chiếu trùng lặp')",[id]));
 const [existing]=(await db.query("select v.name,v.area,extensions.st_x(point) lng,extensions.st_y(point) lat from sportmap.venues v where id='sample-thao-dien'")).rows;
 const review={note:'Kiểm tra trùng lặp cơ sở đã có',name:existing.name,address:existing.area,city_id:'ho-chi-minh-city',lng:existing.lng,lat:existing.lat,sports:['badminton'],source_url:'https://example.test/proof',licence:'CC0',public_access_confirmed:true};
 assert.equal(await actor(admin,()=>db.query("select public.sportmap_review_venue_proposal($1,0,'publish',$2::jsonb) as result",[id,JSON.stringify(review)]).then(r=>r.rows[0].result)),'duplicate');assert.equal((await db.query('select status,revision from sportmap.venue_proposals where id=$1',[id])).rows[0].revision,0);
 const closed=randomUUID();await actor(viewer,()=>db.query("select public.sportmap_propose_venue($1,'closed','sample-thao-dien','Sân mẫu cần kiểm tra','Địa chỉ cơ sở công cộng','https://example.test/proof','Kiểm tra thông tin sân ngừng hoạt động')",[closed]));assert.equal(await actor(admin,()=>db.query("select public.sportmap_review_venue_proposal($1,0,'closed',$2::jsonb) as result",[closed,JSON.stringify({note:'Xác minh thông tin ngừng hoạt động'})]).then(r=>r.rows[0].result)),'conflict');assert.equal((await db.query("select is_public from sportmap.venues where id='sample-thao-dien'")).rows[0].is_public,true);
});
test('V4 rechecks account restrictions, missing host profiles and proposal quota without sharing identities',async()=>{
 const read=()=>db.query("select public.sportmap_game_view_context('v4-host-game',false) as context").then(r=>r.rows[0].context);
 await db.query("insert into sportmap.account_restrictions(user_id,reason) values($1,'Synthetic restriction')",[blocked]);assert.equal(await actor(blocked,read),null);
 await db.query('delete from sportmap.player_profiles where user_id=$1',[host]);assert.equal((await actor(viewer,read)).organizer.status,'private');
 await db.exec("update sportmap.games set host_user_id=null where id='v4-host-game'");assert.equal((await actor(viewer,read)).organizer.status,'missing');await db.query("update sportmap.games set host_user_id=$1 where id='v4-host-game'",[host]);
 for(let n=0;n<5;n++){const result=await actor(host,()=>db.query("select public.sportmap_propose_venue($1,'new',null,'Quota fixture','Public facility fixture','https://example.test/source','Synthetic evidence requiring review') as result",[randomUUID()]).then(r=>r.rows[0].result));assert.equal(result,'saved');}
 assert.equal(await actor(host,()=>db.query("select public.sportmap_propose_venue($1,'new',null,'Quota fixture','Public facility fixture','https://example.test/source','Synthetic evidence requiring review') as result",[randomUUID()]).then(r=>r.rows[0].result)),'limited');
 const id=(await db.query("select id from sportmap.venue_proposals where submitted_by=$1 limit 1",[host])).rows[0].id;
 assert.equal(await actor(admin,()=>db.query("select public.sportmap_review_venue_proposal($1,null,'reject','{\"note\":\"Verified synthetic rejection\"}'::jsonb) as result",[id]).then(r=>r.rows[0].result)),'invalid');
});
test('V4 rollback revokes only new RPC, retains approved source and old APIs',async()=>{
 await db.exec(await readFile(new URL('../../../scripts/audit-catalog.sql',import.meta.url),'utf8'));
 await db.exec(await readFile(new URL('../../../supabase/rollback/20261118000100_ux_v4_game_context.sql',import.meta.url),'utf8'));await db.exec(await readFile(new URL('../../../supabase/rollback/20261118000200_venue_proposals.sql',import.meta.url),'utf8'));
 const [acl]=(await db.query("select has_function_privilege('authenticated','public.sportmap_game_view_context(text,boolean)','execute') as new_rpc,has_function_privilege('authenticated','public.sportmap_save_discovery_profile_v4(text,text,text,text,text[],text,text,text,jsonb,text,jsonb,jsonb,jsonb)','execute') as previous_rpc")).rows;assert.equal(acl.new_rpc,false);assert.equal(acl.previous_rpc,true);assert.ok((await db.query('select count(*)::int n from sportmap.venue_editorial_sources')).rows[0].n>0);
});
