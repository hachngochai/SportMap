import test from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {PgDialect} from 'drizzle-orm/pg-core';
import {newDatabase,initializeDatabase} from './fixtures/db.mjs';
import {timeFilterSchema,availabilitySchema,matchesGameTime,validTimeHorizon,availabilityOverlap} from '../src/modules/games/time-domain.ts';
import {discoverGamesQuery} from '../src/modules/map/discovery-query.ts';
import {emptyAssessment} from '../src/modules/games/sport-domain.ts';
import {discoveryScope} from '../src/modules/map/discovery-cursor.ts';

test('AA time/availability DB matches timezone, half-open and overnight semantics; saves schedules without inferring legacy hours',async()=>{
 const db=newDatabase(),dialect=new PgDialect(),now=new Date('2026-11-17T10:00:00Z'),zone='Asia/Ho_Chi_Minh';
 const filter=(preset,extra={})=>({version:1,preset,overnight:false,...extra});
 try{
  await initializeDatabase(db);await db.exec('update sportmap.aa_capability set ready=true,profile_policy=true');
  const cases=[
   ['2026-11-17T09:59:59Z',filter('today'),false],['2026-11-17T10:00:00Z',filter('today'),true],
   ['2026-11-17T17:00:00Z',filter('today'),false],['2026-11-17T17:00:00Z',filter('tomorrow'),true],
   ['2026-11-18T12:00:00Z',filter('tomorrow',{startMinute:1080,endMinute:1140}),false],
   ['2026-11-18T11:00:00Z',filter('tomorrow',{startMinute:1080,endMinute:1140}),true],
   ['2026-11-18T17:30:00Z',filter('tomorrow',{startMinute:1320,endMinute:120,overnight:true}),true],
   ['2026-11-19T02:00:00Z',filter('tomorrow',{startMinute:1320,endMinute:120,overnight:true}),false],
   ['2026-11-20T17:00:00Z',filter('weekend'),true],['2026-11-22T17:00:00Z',filter('weekend'),false],
   ['2026-11-18T17:00:00Z',filter('date',{startDate:'2026-11-18'}),false],
   ['2026-11-19T16:59:59Z',filter('range',{startDate:'2026-11-18',endDate:'2026-11-19'}),true],
   ['2026-12-17T10:00:00Z',filter('upcoming'),false],
  ];
  for(const [starts,f,expected]of cases){assert.equal(timeFilterSchema.safeParse(f).success,true);assert.equal(matchesGameTime(starts,f,now,zone),expected,JSON.stringify([starts,f]));assert.equal((await db.query('select sportmap.game_time_matches($1,$2,$3,$4::jsonb) ok',[starts,zone,now.toISOString(),JSON.stringify(f)])).rows[0].ok,expected);}
  for(const f of [filter('today',{startMinute:1320,endMinute:120}),filter('range',{startDate:'2026-11-18',endDate:'2027-01-01'}),filter('date',{startDate:'2026-02-30'}),filter('today',{startMinute:1.5,endMinute:30}),filter('today',{startMinute:60})]){assert.equal(timeFilterSchema.safeParse(f).success,false);assert.equal((await db.query('select sportmap.valid_game_time_filter($1::jsonb) ok',[JSON.stringify(f)])).rows[0].ok,false);}
  assert.equal(validTimeHorizon(filter('date',{startDate:'2026-11-16'}),now,zone),false);assert.equal(validTimeHorizon(filter('date',{startDate:'2026-12-18'}),now,zone),false);
  const make=(timeZone,day,start,end,overnight=false)=>({version:1,timeZone,flexible:false,intervals:[{day,start,end,overnight}]});
  const a=make(zone,2,1080,1200),b=make('UTC',2,660,780),c=make('UTC',3,660,780),overnight=make(zone,2,1380,120,true),following=make(zone,3,60,180);
  for(const [left,right,expected]of [[a,b,'overlap'],[a,c,'none'],[overnight,following,'overlap'],[null,b,'unknown'],[a,{version:1,timeZone:zone,flexible:true,intervals:[]},'overlap']]){
   assert.equal(availabilityOverlap(left,right,now),expected);assert.equal((await db.query('select sportmap.availability_overlap($1::jsonb,$2::jsonb,$3) value',[left&&JSON.stringify(left),right&&JSON.stringify(right),now.toISOString()])).rows[0].value,expected);
  }
  for(const [anchor,left,right,expected]of [
    ['2026-11-17T00:00:00Z',make(zone,7,1380,60,true),make(zone,1,30,60),'overlap'],
    ['2026-11-17T00:00:00Z',make(zone,7,1380,60,true),make(zone,1,60,90),'none'],
    ['2026-03-08T06:00:00Z',make('America/New_York',7,130,140),make('America/New_York',7,130,140),'none'],
    ['2026-03-08T06:00:00Z',make('America/New_York',7,150,190),make('America/New_York',7,150,190),'overlap'],
    ['2026-11-01T05:45:00Z',make('America/New_York',7,70,80),make('America/New_York',7,70,80),'overlap'],
    ['2026-03-08T06:00:00Z',make('America/New_York',7,150,210),make('UTC',7,425,430),'overlap'],
    ['2026-03-08T06:00:00Z',make('America/New_York',7,90,150),make('UTC',7,425,430),'none'],
    ['2026-11-01T04:00:00Z',make('America/New_York',7,90,120),make('UTC',7,390,400),'overlap'],
    ['2026-11-17T00:00:00Z',make('Asia/Saigon',7,1380,60,true),make('Asia/Bangkok',1,30,60),'overlap'],
    ['2026-11-17T00:00:00Z',make(zone,1,120,180),make('UTC',7,1140,1200),'overlap'],
    ['2026-11-17T00:00:00Z',make('Asia/Kathmandu',2,720,750),make(zone,2,795,825),'overlap'],
    ['2026-11-17T00:00:00Z',make('Asia/Kathmandu',2,720,750),make(zone,2,825,855),'none'],
  ]){assert.equal(availabilityOverlap(left,right,new Date(anchor)),expected);assert.equal((await db.query('select sportmap.availability_overlap($1::jsonb,$2::jsonb,$3) value',[JSON.stringify(left),JSON.stringify(right),anchor])).rows[0].value,expected);}
  for(const schedule of [a,b,overnight,{...a,intervals:[...a.intervals,{day:4,start:480,end:600,overnight:false}]}]){assert.equal(availabilitySchema.safeParse(schedule).success,true);assert.equal((await db.query('select sportmap.valid_weekly_availability($1::jsonb) ok',[JSON.stringify(schedule)])).rows[0].ok,true);}
  for (const invalidSchedule of [{...a,timeZone:'Not/A_Zone'},{...a,intervals:[]}]) {
   assert.equal((await db.query('select sportmap.availability_overlap($1,$2) value',
    [JSON.stringify(invalidSchedule),JSON.stringify(a)])).rows[0].value,'unknown');
  }
  const invalid={...a,intervals:[{day:1,start:1380,end:60,overnight:false}]};assert.equal(availabilitySchema.safeParse(invalid).success,false);assert.equal((await db.query('select sportmap.valid_weekly_availability($1::jsonb) ok',[JSON.stringify(invalid)])).rows[0].ok,false);
  const actor=randomUUID();await db.query('insert into auth.users(id) values($1)',[actor]);await db.exec('set role authenticated');await db.query("select set_config('request.jwt.claim.sub',$1,false)",[actor]);
  const rpc=async(name,args=[])=> (await db.query(`select public.${name}(${args.map((_,i)=>'$'+(i+1)).join(',')}) value`,args)).rows[0].value;
  const profile=['ho-chi-minh-city','profile','weekend','social',['running'],'','Runner','','{}','v1:14335:4789','{}',JSON.stringify({running:[emptyAssessment('running','profile')]})];
  assert.equal(await rpc('sportmap_save_discovery_profile_v3',profile),'saved');assert.equal(await rpc('sportmap_my_availability'),null);
  assert.equal(await rpc('sportmap_save_discovery_profile_v4',[...profile,JSON.stringify(a)]),'saved');assert.deepEqual(await rpc('sportmap_my_availability'),a);
  const domainsBefore=await rpc('sportmap_my_sport_domains');
  assert.equal(await rpc('sportmap_save_discovery_profile_v2',profile.slice(0,11)),'saved','legacy clients keep their endpoint while AA is active');
  assert.deepEqual(await rpc('sportmap_my_availability'),a,'a legacy profile edit must not erase precise weekly hours');
  assert.deepEqual(await rpc('sportmap_my_sport_domains'),domainsBefore,'legacy fields do not reclassify or erase versioned assessments');
  assert.equal(await rpc('sportmap_save_discovery_profile_v4',[...profile,JSON.stringify(invalid)]),'invalid');assert.deepEqual(await rpc('sportmap_my_availability'),a);
  await db.exec('reset role');
  const input={area:{mode:'bounds',bounds:{west:101.8,south:7.8,east:116,north:23.5}},sportId:'running',time:filter('tomorrow',{startMinute:1080,endMinute:1200})};
  const query=dialect.sqlToQuery(discoverGamesQuery('VN',input,now));await db.query(query.sql,query.params);
  assert.notEqual(discoveryScope('games','VN',input),discoveryScope('games','VN',{...input,time:filter('today')}));
 }finally{await db.close();}
});
