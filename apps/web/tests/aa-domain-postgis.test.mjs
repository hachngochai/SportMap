import test from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {newDatabase,initializeDatabase} from './fixtures/db.mjs';
import {sportDomains,emptyAssessment,assessmentSchema,parseAssessment,matchesAssessment,parsePace,formatPace} from '../src/modules/games/sport-domain.ts';
import {PgDialect} from 'drizzle-orm/pg-core';
import {discoverGamesQuery} from '../src/modules/map/discovery-query.ts';
test('AA-disabled discovery queries remain compatible with the pre-AA schema',async()=>{
 const db=newDatabase();try{await initializeDatabase(db,{through:'20261116999999.sql'});const query=new PgDialect().sqlToQuery(discoverGamesQuery('VN',{area:{mode:'bounds',bounds:{west:101.8,south:7.8,east:116,north:23.5}}},new Date()));await db.exec('set role sportmap_discovery_reader');assert.ok((await db.query(query.sql,query.params)).rows.length>0);}finally{await db.close();}
});

test('AA catalog and database agree for nine sports; profile/create roundtrip, no verification or legacy conversion, ranges and namespaces',async()=>{
 const db=newDatabase();
 const root=async()=>db.exec('reset role');
 const actor=async id=>{await root();await db.exec('set role authenticated');await db.query("select set_config('request.jwt.claim.sub',$1,false)",[id]);};
 const rpc=async(name,args=[])=> (await db.query(`select public.${name}(${args.map((_,i)=>'$'+(i+1)).join(',')}) value`,args)).rows[0].value;
 const sqlValid=async(sport,value,kind='game')=>{await root();return (await db.query('select sportmap.valid_sport_assessment($1,$2::jsonb,$3) ok',[sport,JSON.stringify(value),kind])).rows[0].ok;};
 const created=[];
 const samples=sportDomains.map(s=>{
  const value=emptyAssessment(s.id,'profile'),system=s.systems.find(x=>!x.disciplines||x.disciplines.includes(value.disciplineId));
  if(system)Object.assign(value,{requirement:'range',systemId:system.id,systemVersion:system.version,source:system.source,min:system.levels?.[0].value??system.min,max:system.levels?.[1].value??system.max});
  if(s.id==='running')value.metrics={distanceKm:5,paceMin:330,paceMax:420};
  if(s.id==='cycling')value.metrics={distanceKm:40,speedMin:20,speedMax:25};
  if(s.id==='swimming')value.metrics={distanceM:1000,swimPaceMin:90,swimPaceMax:120};
  return value;
 });
 try{
  await initializeDatabase(db);await db.exec('update sportmap.aa_capability set ready=true,profile_policy=true');
  assert.equal(sportDomains.length,9);
  const rows=(await db.query('select definition from sportmap.sport_domain_catalog order by sport_id')).rows.map(r=>r.definition);
  assert.deepEqual(rows,[...sportDomains].sort((a,b)=>a.id.localeCompare(b.id)));
  await db.exec("insert into sportmap.venue_sports(venue_id,sport_id) select 'sample-thao-dien',id from sportmap.sports on conflict do nothing");
  const start=(await db.query("select to_char((now()+interval '1 day') at time zone 'Asia/Ho_Chi_Minh','YYYY-MM-DD HH24:MI') t")).rows[0].t;
  for(const value of samples){
   assert.equal(assessmentSchema.safeParse(value).success,true,value.sportId);assert.equal(await sqlValid(value.sportId,value,'profile'),true,value.sportId);
   const id=randomUUID();await root();await db.query('insert into auth.users(id) values($1)',[id]);await actor(id);
   const args=['ho-chi-minh-city','profile','weekend','social',[value.sportId],'PRIVATE','Test','',JSON.stringify({[value.sportId]:'advanced'}),'v1:14335:4789','{}',JSON.stringify({[value.sportId]:[value]})];
   assert.equal(await rpc('sportmap_save_discovery_profile_v3',args),'saved');
   assert.deepEqual(await rpc('sportmap_my_sport_domains'),{[value.sportId]:[value]});
   const request=randomUUID();assert.equal(await rpc('sportmap_create_game_v3',[request,value.sportId,'sample-thao-dien',start,2,'all','{}','','{}',null,JSON.stringify(value),null,null]),'created',value.sportId);
   created.push({actor:id,id:'game-'+request,value});
   assert.equal(await rpc('sportmap_create_game_v3',[request,value.sportId,'sample-thao-dien',start,2,'all','{}','','{}',null,JSON.stringify(value),null,null]),'created','idempotent '+value.sportId);
   await root();assert.equal((await db.query('select skill_level from sportmap.player_sports where user_id=$1',[id])).rows[0].skill_level,'advanced');
   const stored=(await db.query('select sport_domain,brief from sportmap.games where id=$1',['game-'+request])).rows[0];assert.deepEqual(stored.sport_domain,value);
   if(value.sportId==='running')assert.equal(stored.brief.pace_min,330);
  }
  for(const game of created){
   const input={area:{mode:'bounds',bounds:{west:101.8,south:7.8,east:116,north:23.5}},sportId:game.value.sportId,domain:{assessment:game.value,includeUnclassified:false}};
   const query=new PgDialect().sqlToQuery(discoverGamesQuery('VN',input,new Date(),undefined,true));
   await db.exec('set role sportmap_discovery_reader');const results=(await db.query(query.sql,query.params)).rows;assert.ok(results.some(r=>r.game.id===game.id));assert.ok(results.every(r=>r.game.assessment));await root();
  }
  const game=created.find(g=>g.value.sportId==='badminton');
  const participant=created.find(g=>g.value.sportId==='tennis').actor;
  await root();await db.exec("update sportmap.countries set game_inbox_enabled=true where code='VN'");
  await db.query("insert into sportmap.participations(game_id,player_id,status) values($1,$2,'confirmed')",[game.id,participant]);
  await actor(game.actor);
  const changed={...game.value,min:2,max:4};
  assert.equal(await rpc('sportmap_reschedule_game_v2',[game.id,0,'sample-thao-dien',start,JSON.stringify(changed)]),'rescheduled');
  assert.equal(await rpc('sportmap_reschedule_game_v2',[game.id,0,'sample-thao-dien',start,JSON.stringify(changed)]),'stale');
  await actor(created.find(g=>g.value.sportId==='tennis').actor);assert.equal(await rpc('sportmap_reschedule_game_v2',[game.id,1,'sample-thao-dien',start,JSON.stringify(changed)]),'forbidden');
  await root();const history=(await db.query('select sport_domain from sportmap.game_schedule_history where game_id=$1',[game.id])).rows[0];assert.deepEqual(history.sport_domain,game.value);
  assert.equal((await db.query('select status from sportmap.participations where game_id=$1 and player_id=$2',[game.id,participant])).rows[0].status,'needs_reconfirmation');
  assert.equal((await db.query("select count(*)::int n from sportmap.game_events e join sportmap.game_inbox i on i.event_id=e.id where e.game_id=$1 and e.kind='GameRescheduled' and e.schedule_revision=1 and i.recipient_id=$2",[game.id,participant])).rows[0].n,1,'domain-only edits notify existing participants once');
  const badminton=samples.find(s=>s.sportId==='badminton');
  const invalid=[{...badminton,source:'verified'},{...badminton,systemId:'usta.ntrp.entered'},{...badminton,min:6,max:2},{...badminton,systemVersion:2},{...badminton,metrics:{paceMin:330,paceMax:400}},{...badminton,verified:true},{...badminton,purpose:null}];
  for(const value of invalid){assert.equal(assessmentSchema.safeParse(value).success,false);assert.equal(await sqlValid('badminton',value),false,JSON.stringify(value));}
  const dupr={...emptyAssessment('pickleball'),requirement:'range',systemId:'dupr.entered',systemVersion:1,source:'external-unverified',min:3,max:4};
  assert.equal(await sqlValid('pickleball',dupr),true);assert.equal(await sqlValid('pickleball',{...dupr,min:0}),false);
  assert.equal(matchesAssessment({...dupr,formatId:'doubles'},{assessment:dupr,includeUnclassified:true}),false);
  const pool=samples[0],carom={...pool,disciplineId:'carom',formatId:'carom-3',systemId:'sportmap.carom.self'};
  assert.equal(matchesAssessment(carom,{assessment:pool,includeUnclassified:true}),false);
  const nr={...dupr,requirement:'unknown'};delete nr.min;delete nr.max;
  assert.equal(await sqlValid('pickleball',nr),true);
  for(const [candidate,includeUnclassified,expected]of [[nr,false,false],[nr,true,true],[{...nr,systemId:'sportmap.pickleball.self',source:'self'},true,false],[{...nr,formatId:'doubles'},true,false]]){
   const filter={assessment:dupr,includeUnclassified};assert.equal(matchesAssessment(candidate,filter),expected,'NR is unknown, never zero or a cross-system match');
   await root();assert.equal((await db.query('select sportmap.sport_domain_matches($1::jsonb,$2::jsonb) ok',[JSON.stringify(candidate),JSON.stringify(filter)])).rows[0].ok,expected);
  }
  for(const [value,filter]of [[badminton,{assessment:{...badminton,min:2,max:3},includeUnclassified:false}],[null,{assessment:badminton,includeUnclassified:true}],[null,{assessment:badminton,includeUnclassified:false}],[dupr,{assessment:{...dupr,min:4.5,max:5},includeUnclassified:false}]]){
   await root();const dbMatch=(await db.query('select sportmap.sport_domain_matches($1::jsonb,$2::jsonb) ok',[value?JSON.stringify(value):null,JSON.stringify(filter)])).rows[0].ok;assert.equal(dbMatch,matchesAssessment(value,filter));
  }
  assert.equal(parsePace('5:30'),330);assert.equal(formatPace(330),'5:30');assert.ok(Number.isNaN(parsePace('5:60')));assert.ok(Number.isNaN(parsePace('5.30')));
  assert.equal(parseAssessment({...dupr,requirement:'unknown',min:undefined,max:undefined},'pickleball','profile')?.requirement,'unknown');
 }finally{await db.close();}
});
