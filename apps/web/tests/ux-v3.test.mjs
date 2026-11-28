import assert from 'node:assert/strict';
import {before,after,test} from 'node:test';
import {readFile} from 'node:fs/promises';
import {signInDestination} from '../src/modules/auth/destination.ts';
import {emptyAssessment} from '../src/modules/games/sport-domain.ts';
import {randomUUID} from 'node:crypto';
import {PgDialect} from 'drizzle-orm/pg-core';
import {initializeDatabase,newDatabase} from './fixtures/db.mjs';
import {normalizePlaceName,placeSearchWords,validSearchText} from '../src/modules/map/places.ts';
import {discoveryInput,venueDiscoveryInput} from '../src/modules/map/discovery-input.ts';
import {defaultFilters,gameQuery,venueQuery} from '../src/modules/map/discovery-filters.ts';
import {savedDiscovery,restoreDiscovery,discoveryUrl,canonicalDiscoveryUrl,readDiscoveryUrl} from '../src/modules/map/discovery-history.ts';
import {discoveryScope} from '../src/modules/map/discovery-cursor.ts';
import {discoverGamesQuery,discoverVenuesQuery,textNameFilter} from '../src/modules/map/discovery-query.ts';
import {venueMarkerGroups} from '../src/modules/map/providers/venue-markers.ts';
import {playCell} from '../src/modules/players/play-area.ts';

const db=newDatabase(),dialect=new PgDialect(),bounds={west:101.8,south:7.8,east:116,north:23.5},region={mode:'region',regionId:'vn:province:79',catalogVersion:'synthetic-v3'};
const exec=async query=>{const {sql,params}=dialect.sqlToQuery(query);return(await db.query(sql,params)).rows;};
const root=()=>db.exec('reset role');
const actor=async id=>{await root();await db.exec('set role authenticated');await db.query("select set_config('request.jwt.claim.sub',$1,false)",[id]);};
const rpc=async(name,args)=>{const p=args.map((_,i)=>'$'+(i+1)).join(',');return(await db.query('select public.'+name+'('+p+') as v',args)).rows[0].v;};
let viewer,inside,outside,border,hidden,legacy;
before(async()=>{
 await initializeDatabase(db);await db.exec('update sportmap.aa_capability set ready=true,profile_policy=true,search_ready=true');
 await db.exec(`insert into sportmap.search_regions(id,country_code,kind,label,catalog_version,source_url,geometry) values
 ('vn:province:79','VN','province','Tỉnh Thử Đường','synthetic-v3','https://example.test/synthetic',extensions.st_multi(extensions.st_makeenvelope(106.70,10.70,107.2,11.2,4326))),
 ('vn:province:01','VN','province','Tỉnh Khác','synthetic-v3','https://example.test/synthetic',extensions.st_multi(extensions.st_makeenvelope(105.5,20.5,106.0,21.5,4326)));
 insert into sportmap.search_regions(id,country_code,kind,label,parent_id,catalog_version,source_url,geometry) values
 ('vn:commune:00001','VN','commune','Phường An Bình','vn:province:79','synthetic-v3','https://example.test/synthetic',extensions.st_multi(extensions.st_makeenvelope(106.70,10.70,106.8,10.8,4326))),
 ('vn:commune:00002','VN','commune','Phường An Bình','vn:province:01','synthetic-v3','https://example.test/synthetic',extensions.st_multi(extensions.st_makeenvelope(105.6,20.6,105.8,20.8,4326)));`);
 const person=async(name,point,mode='profile')=>{
  await root();const id=randomUUID();await db.query('insert into auth.users(id) values($1)',[id]);
  await db.query(`insert into sportmap.player_profiles(user_id,city_id,visible,disclose_profile,play_time,play_style,display_name,private_area_note,play_cell) values($1,'ho-chi-minh-city',$2,$3,'weekend','social',$4,'PRIVATE NOTE NEVER RETURN',$5)`,[id,mode!=='hidden',mode==='profile',name,point?playCell(point):null]);
  await db.query("insert into sportmap.player_sports(user_id,sport_id) values($1,'badminton')",[id]);return {id,profile:(await db.query('select id from sportmap.player_profiles where user_id=$1',[id])).rows[0].id};
 };
 viewer=await person('Viewer',{lng:106.71,lat:10.79});inside=await person('Far inside',{lng:107.01,lat:11.01});outside=await person('Near outside',{lng:106.69,lat:10.79});border=await person('Border center outside',{lng:106.699,lat:10.79});hidden=await person('Hidden',{lng:106.75,lat:10.79},'hidden');legacy=await person('Legacy no cell',null,'hidden');
});
after(()=>db.close());

test('V3 name normalization, bounds and distinct region/radius contracts survive URL/history/cursor',()=>{
 assert.equal(normalizePlaceName('  ĐẶNG   đường Đỗ  '),'dang duong do');assert.deepEqual(placeSearchWords('TP HCM'),['tp','hcm']);
 assert.equal(discoveryInput.safeParse({area:{mode:'bounds',bounds},query:'x'.repeat(101)}).success,false);
 assert.equal(discoveryInput.safeParse({area:{...region,center:{lng:1,lat:2}},query:'Đường'}).success,false);
 const filters={...defaultFilters(bounds),query:'Đường Đỗ',sportId:'badminton',area:region,areaLabel:'Tỉnh Thử Đường'};
 assert.equal(gameQuery(filters).query,'Đường Đỗ');assert.equal(venueQuery(filters).query,'Đường Đỗ');
 const saved=savedDiscovery(filters,'games',0);assert.deepEqual(gameQuery(restoreDiscovery(saved,bounds,{aa:true,v2:true}).filters),gameQuery(filters));
 const url=discoveryUrl('http://localhost/',filters,'games');assert.equal(new URL(url,'http://localhost').searchParams.get('q'),'Đường Đỗ');assert.equal(readDiscoveryUrl(new URL(url,'http://localhost').href,bounds,{aa:true,v2:true}).filters.query,filters.query);
 assert.notEqual(discoveryScope('games','VN',gameQuery(filters)),discoveryScope('games','VN',gameQuery({...filters,query:'Khác'})));
});
test('Discovery shares search limits and restores scroll and view across browser history entries',()=>{
 const filters=defaultFilters(bounds);
 for (const [query,accepted] of [['một hai ba bốn năm sáu bảy tám',true],['một hai ba bốn năm sáu bảy tám chín',false],['a\u0000b',false]]) {
  assert.equal(validSearchText(query),accepted);
  for(const schema of [discoveryInput,venueDiscoveryInput]) {
   assert.equal(schema.safeParse({area:filters.area,query}).success,accepted);
  }
 }
 for(const scroll of [-18,NaN,Infinity]) assert.equal(savedDiscovery(filters,'games',scroll).scroll,0);
 assert.equal(savedDiscovery(filters,'venues',314).scroll,314);
 const base='https://sportmap.test/?view=all';
 assert.equal(new URL(discoveryUrl(base,filters,'games','personalized'),base).searchParams.has('view'),false);
 assert.equal(new URL(discoveryUrl(base,filters,'venues','all'),base).searchParams.get('view'),'all');
 assert.equal(canonicalDiscoveryUrl('https://sportmap.test/?filters=%7B%7D&q=old&view=all',filters,'games',bounds,'personalized'),'/');
 assert.equal(canonicalDiscoveryUrl('https://sportmap.test/my-games',filters,'games',bounds,'personalized'),null);
 assert.equal(canonicalDiscoveryUrl('https://sportmap.test/',{...filters,sportId:'badminton'},'games',bounds,'personalized'),'/?sport=badminton');
 assert.equal(canonicalDiscoveryUrl('https://sportmap.test/',filters,'venues',bounds,'personalized'),'/?tab=venues');
 assert.equal(canonicalDiscoveryUrl('https://sportmap.test/',{...filters,sportId:'badminton'},'venues',bounds,'personalized'),'/?tab=venues&sport=badminton');
 assert.equal(canonicalDiscoveryUrl('https://sportmap.test/',filters,'games',bounds,'all'),'/?view=all');
 assert.equal(canonicalDiscoveryUrl('https://sportmap.test/',{...filters,query:'Rally'},'games',bounds,'personalized'),'/?q=Rally');
 assert.ok(canonicalDiscoveryUrl('https://sportmap.test/',{...filters,level:'advanced'},'games',bounds,'personalized')?.includes('filters='));
 const shortVenues=readDiscoveryUrl('https://sportmap.test/?tab=venues&sport=badminton',bounds,{aa:true,v2:true});
 assert.equal(shortVenues?.collection,'venues');assert.equal(shortVenues?.filters.sportId,'badminton');
});

test('V3 compact markers count venues and merge overlapping targets at all zooms',()=>{
 const rows=Array.from({length:12},(_,i)=>({id:'v'+i,name:'Sân '+i,area:'synthetic',point:{lng:i<4?0:i*0.001,lat:0},gameCount:1,sportIds:i===0?['badminton','football']:['badminton']}));
 const dense=venueMarkerGroups(rows,p=>({x:p.lng*100,y:p.lat}));assert.equal(dense.length,1);assert.equal(dense[0].venues.length,12);
 const zoomed=venueMarkerGroups(rows,p=>({x:p.lng*100000,y:p.lat}));assert.equal(zoomed[0].venues.length,4);assert.equal(zoomed.length,9);
 for(let i=0;i<zoomed.length;i++)for(let j=i+1;j<zoomed.length;j++)assert.ok(Math.abs(zoomed[i].point.lng-zoomed[j].point.lng)*100000>=48);
});
test('V3 text predicates filter before page limit and AND sport/time/level/region under restricted reader',async()=>{
 await root();await db.exec(`insert into sportmap.games(id,sport_id,venue_id,title_vi,title_en,starts_at,open_slots,level,fee_minor,status)
 select 'v3-search-'||n,'badminton','sample-thao-dien',case when n=61 then 'Giao lưu Đường Đỗ' else 'Kèo thường '||n end,'Test',now()+n*interval '1 minute',3,'beginner',0,'open' from generate_series(1,61)n;
 set role sportmap_discovery_reader;`);
 const now=new Date(),input={area:region,sportId:'badminton',query:' DUONG   do ',level:'beginner',hours:24};
 let rows=await exec(discoverGamesQuery('VN',input,now));assert.equal(rows.length,1,JSON.stringify({withoutText:(await exec(discoverGamesQuery('VN',{...input,query:undefined},now))).length,names:(await db.query("select title_vi,level,starts_at from sportmap.games where id='v3-search-61'")).rows}));assert.equal(rows[0].game.id,'v3-search-61');
 assert.equal((await exec(discoverGamesQuery('VN',{...input,sportId:'football'},now))).length,0);
 assert.equal((await exec(discoverGamesQuery('VN',{...input,level:'competitive'},now))).length,0);
 assert.equal((await exec(discoverGamesQuery('VN',{...input,area:{mode:'radius',center:{lng:105.8,lat:21},radiusKm:1}},now))).length,0);
 assert.ok((await exec(discoverVenuesQuery('VN',{area:region,query:'thao dien',sportId:'badminton'}))).length>0);
 const {sql}=await import('drizzle-orm');assert.equal((await exec(sql`select ${textNameFilter('đỗ ĐƯỜNG',sql`'Đỗ Đường'::text`)} as matched`))[0].matched,true);
});
test('V3 region membership uses cell center, differs from radius and never infers a legacy cell',async()=>{
 await actor(viewer.id);
 const find=area=>rpc('sportmap_find_players_v5',['VN','badminton',JSON.stringify(area),null,null,null,null,false,false]);
 const regional=await find(region);assert.equal(regional.status,'ok');const ids=regional.players.map(p=>p.id);
 assert.ok(ids.includes(inside.profile));assert.ok(!ids.includes(outside.profile));assert.ok(!ids.includes(border.profile));assert.ok(!ids.includes(hidden.profile));assert.ok(!ids.includes(legacy.profile));
 assert.doesNotMatch(JSON.stringify(regional),/PRIVATE NOTE|play_cell|coordinates|distanceKm/);
 const radial=await find({mode:'radius',center:{lng:106.71,lat:10.79},radiusKm:3});assert.equal(radial.status,'ok');assert.ok(radial.players.some(p=>p.id===outside.profile));assert.ok(!radial.players.some(p=>p.id===inside.profile));
 assert.equal((await find({...region,regionId:'vn:province:99'})).status,'region_unavailable');
 await root();await db.query("insert into sportmap.player_invites(sender_id,recipient_id,sport_id,status) values($1,$2,'badminton','blocked')",[viewer.id,inside.id]);await actor(viewer.id);
 assert.ok(!(await find(region)).players.some(p=>p.id===inside.profile));
});
test('V3 sparse profile criteria apply before LIMIT; hidden/anonymous remain protected',async()=>{
 await root();const [row]=(await db.query('select sport_domain from sportmap.games where sport_domain is not null limit 1')).rows;
 const criteria={version:2,sportId:'badminton',level:{systemId:'sportmap.badminton.community',systemVersion:1,source:'self',min:3,max:5}};
 await actor(viewer.id);const result=await rpc('sportmap_find_players_v5',['VN','badminton','{"mode":"all"}',null,null,null,JSON.stringify(criteria),false,false]);assert.equal(result.status,'ok');assert.deepEqual(result.players,[]);
 await root();await db.exec('set role anon');await assert.rejects(db.query("select public.sportmap_find_players_v5('VN','badminton','{\"mode\":\"all\"}')"),/permission denied/);
});
test('V3 save wraps v4 atomically, keeps null schedule/unrated valid and validates conditional cell/city',async()=>{
 await root();const id=randomUUID();await db.query('insert into auth.users(id) values($1)',[id]);await actor(id);
 const args=['ho-chi-minh-city','profile','flexible','social',['badminton'],'private','','','{}',null,'{}','{"badminton":[]}',null];
 assert.equal(await rpc('sportmap_save_discovery_profile_v5',args),'invalid_area');
 args[1]='hidden';assert.equal(await rpc('sportmap_save_discovery_profile_v5',args),'saved');
 args[1]='profile';args[9]=playCell({lng:106.735,lat:10.805});assert.equal(await rpc('sportmap_save_discovery_profile_v5',args),'saved');
 const before=await rpc('sportmap_my_player_profile',[]);args[12]='{"invalid":true}';assert.equal(await rpc('sportmap_save_discovery_profile_v5',args),'invalid');assert.deepEqual(await rpc('sportmap_my_player_profile',[]),before);
 args[12]=null;args[0]='ha-noi';assert.equal(await rpc('sportmap_save_discovery_profile_v5',args),'invalid_area');assert.deepEqual(await rpc('sportmap_my_player_profile',[]),before);
});

test('V3 bounded Finder/venue return URLs preserve conditions without open redirects',()=>{
 const search=JSON.stringify({area:region,areaLabel:'Synthetic province',sport:'badminton',level:'',time:'',style:'',overlapOnly:false});const path='/players?'+new URLSearchParams({search});
 assert.equal(signInDestination(path),path);const edit='/account/edit?'+new URLSearchParams({from:'players',returnTo:path});assert.equal(signInDestination(edit),edit);
 assert.equal(signInDestination('/games/new?venue=sample-thao-dien'),'/games/new?venue=sample-thao-dien');
 for(const bad of ['/players?search={}','/players?search='+encodeURIComponent(search)+'&next=https://outside.test','/games/new?venue=https://outside.test','/games/new?venue=sample&venue=other',path+'#private'])assert.equal(signInDestination(bad),'/my-games');
});
test('V3 duplicate region names remain distinct by parent; scoped aliases normalize safely',async()=>{
 await root();const {sql}=await import('drizzle-orm');const rows=await exec(sql`select r.id,parent.label from sportmap.search_regions r join sportmap.search_regions parent on parent.id=r.parent_id where ${textNameFilter('an binh',sql`r.label`)} order by r.id`);assert.equal(rows.length,2);assert.notEqual(rows[0].label,rows[1].label);
});
test('V3 profile matching precedes LIMIT and shared systems do not silently select a format',async()=>{
 await root();const me=randomUUID();await db.query('insert into auth.users(id) values($1)',[me]);const wanted=[];
 for(let i=0;i<26;i++){
  const id=randomUUID();await db.query('insert into auth.users(id) values($1)',[id]);
  const p=(await db.query("insert into sportmap.player_profiles(user_id,city_id,visible,disclose_profile,play_time,play_style,display_name,play_cell) values($1,'ho-chi-minh-city',true,true,'weekend','social',$2,$3) returning id",[id,'Sparse fixture '+i,playCell({lng:106.735,lat:10.805})])).rows[0];
  const assessment={...emptyAssessment('badminton'),formatId:i%2?'singles':'doubles',requirement:'range',systemId:'sportmap.badminton.community',systemVersion:1,source:'self',min:i>=24?3:1,max:i>=24?5:2};
  await db.query(`insert into sportmap.player_sports(user_id,sport_id,sport_domains) values($1,'badminton',$2::text::jsonb)`,[id,JSON.stringify([assessment])]);if(i>=24)wanted.push(p.id);
 }
 await actor(me);const criteria={version:2,sportId:'badminton',level:{systemId:'sportmap.badminton.community',systemVersion:1,source:'self',min:3,max:5}};
 const found=await rpc('sportmap_find_players_v5',['VN','badminton','{"mode":"all"}',null,null,null,JSON.stringify(criteria),false,false]);assert.equal(found.status,'ok');assert.deepEqual(found.players.map(p=>p.id).sort(),wanted.sort());
});
test('V3 anonymous search still needs a group, exposes only tokens, and cannot use named criteria',async()=>{
 await root();const me=randomUUID();await db.query('insert into auth.users(id) values($1)',[me]);
 for(let i=0;i<3;i++){const id=randomUUID();await db.query('insert into auth.users(id) values($1)',[id]);await db.query("insert into sportmap.player_profiles(user_id,city_id,visible,disclose_profile,play_time,play_style,display_name,play_cell,private_area_note) values($1,'ho-chi-minh-city',true,false,'weekend','social','ANON SECRET',$2,'PRIVATE ANON')",[id,playCell({lng:106.75,lat:10.75})]);await db.query("insert into sportmap.player_sports(user_id,sport_id) values($1,'badminton')",[id]);}
 await actor(me);const args=['VN','badminton',JSON.stringify({mode:'radius',center:{lng:106.75,lat:10.75},radiusKm:1}),null,null,null,null,false,false];let found=await rpc('sportmap_find_players_v5',args);assert.equal(found.status,'ok');assert.equal(found.players.length,3);for(const p of found.players)assert.deepEqual(Object.keys(p).sort(),['anonymous','id']);assert.doesNotMatch(JSON.stringify(found),/ANON SECRET|PRIVATE ANON/);
 args[6]=JSON.stringify({version:2,sportId:'badminton',formatIds:['doubles']});found=await rpc('sportmap_find_players_v5',args);assert.deepEqual(found.players,[]);
});
test('V3 current province geometry is authoritative for v5 and retained v4 clients',async()=>{
 await root();await db.exec(`insert into sportmap.search_regions(id,country_code,kind,label,catalog_version,source_url,geometry) values('vn:province:98','VN','province','Synthetic triangle','synthetic-v3','https://example.test/synthetic',extensions.st_multi(extensions.st_geomfromtext('POLYGON((106.6 10.6,107 10.6,106.6 11,106.6 10.6))',4326)));
 insert into sportmap.cities(id,name_vi,name_en,country_code,time_zone,currency,center,bounds,search_region_id) select 'vn-province-98',label,label,'VN','Asia/Ho_Chi_Minh','VND',extensions.st_pointonsurface(geometry),extensions.st_envelope(geometry),id from sportmap.search_regions where id='vn:province:98';`);
 const id=randomUUID();await db.query('insert into auth.users(id) values($1)',[id]);await actor(id);const args=['vn-province-98','profile','flexible','social',['badminton'],'','','','{}',playCell({lng:106.9,lat:10.9}),'{}','{"badminton":[]}',null];assert.equal(await rpc('sportmap_save_discovery_profile_v5',args),'invalid_area');await assert.rejects(rpc('sportmap_save_discovery_profile_v4',args),/selected_play_cell_outside_region/);assert.deepEqual((await db.query('select * from public.sportmap_my_player_profile()')).rows,[]);
 args[9]=playCell({lng:106.65,lat:10.65});assert.equal(await rpc('sportmap_save_discovery_profile_v5',args),'saved');
});
test('V3 mid-transaction failure rolls every profile table back, and additive rollback keeps v4 usable',async()=>{
 await root();const id=randomUUID();await db.query('insert into auth.users(id) values($1)',[id]);await actor(id);const args=['ho-chi-minh-city','hidden','flexible','social',['badminton'],'private','Before','','{}',null,'{}','{"badminton":[]}',null];assert.equal(await rpc('sportmap_save_discovery_profile_v5',args),'saved');const before=await rpc('sportmap_my_player_profile',[]);
 await root();await db.exec(`create function sportmap.v3_test_failure() returns trigger language plpgsql as $$begin if new.user_id='${id}'::uuid and new.sport_id='running' then raise exception 'synthetic transaction failure';end if;return new;end$$;create trigger v3_test_failure before insert on sportmap.player_sports for each row execute function sportmap.v3_test_failure();`);
 await actor(id);args[4]=['badminton','running'];args[6]='After';args[11]='{"badminton":[],"running":[]}';await assert.rejects(rpc('sportmap_save_discovery_profile_v5',args),/synthetic transaction failure/);assert.deepEqual(await rpc('sportmap_my_player_profile',[]),before);
 await root();await db.exec('drop trigger v3_test_failure on sportmap.player_sports;drop function sportmap.v3_test_failure()');await db.exec(await readFile(new URL('../../../supabase/rollback/20261117000500_ux_v3_search_regions.sql',import.meta.url),'utf8'));await actor(id);args[4]=['badminton'];args[11]='{"badminton":[]}';args[6]='Before';await assert.rejects(rpc('sportmap_save_discovery_profile_v5',args),/permission denied/);assert.equal(await rpc('sportmap_save_discovery_profile_v4',args),'saved');assert.deepEqual(await rpc('sportmap_my_player_profile',[]),before);
});
