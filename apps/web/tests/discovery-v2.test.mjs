import test from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {readFile} from 'node:fs/promises';
import {newDatabase,initializeDatabase} from './fixtures/db.mjs';
import {searchCriteriaSchema,canonicalCriteria,criteriaSummary,searchMatchKind} from '../src/modules/games/search-criteria.ts';
import {emptyAssessment,assessmentSchema,matchesAssessment,parsePace,sportDomains} from '../src/modules/games/sport-domain.ts';
import {presetAssessment,sessionPresets,sessionPresetVersion} from '../src/modules/games/session-presets.ts';
import {discoveryScope} from '../src/modules/map/discovery-cursor.ts';
import {PgDialect} from 'drizzle-orm/pg-core';
import {discoverGamesQuery} from '../src/modules/map/discovery-query.ts';
import {savedDiscovery,restoreDiscovery} from '../src/modules/map/discovery-history.ts';
import {defaultFilters} from '../src/modules/map/discovery-filters.ts';

const level={systemId:'sportmap.badminton.community',systemVersion:1,source:'self',min:3,max:5};
const criteria={version:2,sportId:'badminton',level};
const single={...emptyAssessment('badminton'),formatId:'singles',requirement:'range',...level};
const double={...single,formatId:'doubles'};
test('V2 search has no implicit predicates, shared format OR, range overlap and explicit unknown policy',()=>{
 assert.equal(canonicalCriteria({version:2,sportId:'badminton',metrics:{},context:{}}),undefined);
 for(const assessment of [single,double])assert.equal(searchMatchKind({sportId:'badminton',assessment},criteria),'matched');
 assert.equal(searchMatchKind({sportId:'badminton',assessment:single},{...criteria,formatIds:['doubles']}),null);
 assert.equal(searchMatchKind({sportId:'badminton',assessment:double},{...criteria,formatIds:['doubles']}),'matched');
 for(const assessment of [null,{...single,requirement:'unknown',min:undefined,max:undefined}]){
  assert.equal(searchMatchKind({sportId:'badminton',assessment,level:'competitive'},criteria),null);
  assert.equal(searchMatchKind({sportId:'badminton',assessment,level:'competitive'},{...criteria,includeUnclassified:true}),'unclassified');
 }
 assert.equal(searchMatchKind({sportId:'badminton',assessment:{...single,requirement:'any',min:undefined,max:undefined}},criteria),'open');
 assert.equal(searchMatchKind({sportId:'badminton',assessment:null,level:'all'},criteria),'open');
 assert.equal(searchMatchKind({sportId:'badminton',assessment:{...single,requirement:'newcomers',min:undefined,max:undefined}},criteria),null);
 assert.equal(searchMatchKind({sportId:'badminton',assessment:{...single,min:5,max:6}},criteria),'matched','inclusive range endpoint');
 assert.equal(searchMatchKind({sportId:'badminton',assessment:{...single,min:6,max:6}},criteria),null);
 for(const assessment of [null,single,double])assert.equal(searchMatchKind({sportId:'badminton',assessment,level:'competitive'},undefined),'matched');
 assert.equal(assessmentSchema.safeParse({...emptyAssessment('running'),metrics:{paceMin:330}}).success,false,'write assessment still requires complete pace pair');
});
test('V2 criteria require rating identity and explicit format only for separate-rating systems; quantitative criteria stay optional',()=>{
 const dupr={version:2,sportId:'pickleball',level:{systemId:'dupr.entered',systemVersion:1,source:'external-unverified',min:3,max:4}};
 assert.equal(searchCriteriaSchema.safeParse(dupr).success,false);
 assert.equal(searchCriteriaSchema.safeParse({...dupr,formatIds:['doubles']}).success,true);
 assert.equal(searchCriteriaSchema.safeParse({...dupr,formatIds:['singles','doubles']}).success,false);
 assert.equal(searchCriteriaSchema.safeParse(criteria).success,true);
 assert.equal(searchCriteriaSchema.safeParse({...criteria,formatIds:['singles','doubles']}).success,true);
 const running={version:2,sportId:'running',metrics:{paceMin:parsePace('5:30'),paceMax:parsePace('6:30'),distanceKm:10}};
 assert.equal(searchCriteriaSchema.safeParse(running).success,true);
 assert.equal(searchCriteriaSchema.safeParse({...running,metrics:{paceMin:330}}).success,true,'search may have a single bound');
 assert.equal(searchCriteriaSchema.safeParse({...running,metrics:{paceMin:390,paceMax:330}}).success,false);
 const game={sportId:'running',assessment:{...emptyAssessment('running'),metrics:{paceMin:300,paceMax:345,distanceKm:5}}};
 assert.equal(searchMatchKind(game,running),'matched');
 assert.equal(searchMatchKind({...game,assessment:{...game.assessment,metrics:{paceMin:240,paceMax:329,distanceKm:5}}},running),null,'fastest upper pace is below requested overlap');
 assert.equal(searchMatchKind({sportId:'running',assessment:null,brief:{distance_km:5,pace_min:330,pace_max:420}},running),'matched','known legacy quantitative units can match without remapping level');
 const area={mode:'radius',center:{lng:106.71,lat:10.81},radiusKm:3};
 assert.equal(discoveryScope('games','VN',{area,sportId:'badminton',criteria:{...criteria,formatIds:['singles','doubles']}}),discoveryScope('games','VN',{area,sportId:'badminton',criteria:{...criteria,formatIds:['doubles','singles']}}));
 const bounds={west:101.8,south:7.8,east:116,north:23.5},filters={...defaultFilters(bounds),sportId:'badminton',area,areaLabel:'Khu vực đã chọn',criteria};
 const persisted=savedDiscovery(filters,'games',1200),restored=restoreDiscovery(JSON.parse(JSON.stringify(persisted)),bounds,{aa:true,v2:true});
 assert.deepEqual(JSON.parse(JSON.stringify(restored.filters)),JSON.parse(JSON.stringify(filters)));assert.equal(restored.scroll,1200);assert.equal(restoreDiscovery({...persisted,query:{...persisted.query,criteria:{...criteria,formatIds:['fake']}}},bounds,{aa:true,v2:true}),null);
 assert.equal(restoreDiscovery(persisted,bounds,{aa:true,v2:false}).filters.criteria,undefined,'old gate ignores V2 criteria safely');
 assert.doesNotMatch(JSON.stringify(persisted),/deviceLocation|accuracyMeters|accessToken|results/);
 assert.notEqual(discoveryScope('games','VN',{area,sportId:'badminton',criteria}),discoveryScope('games','VN',{area,sportId:'badminton',criteria:{...criteria,formatIds:['doubles']}}));
});
test('V2 SQL/TS parity, actual singles+doubles discovery, reader grants and format write invariants',async()=>{
 const db=newDatabase();try{
  await initializeDatabase(db);
  await db.exec('set role anon');assert.equal((await db.query('select public.sportmap_search_capability() value')).rows[0].value.ready,false);await db.exec('reset role');
  await db.exec('update sportmap.aa_capability set ready=true,profile_policy=true,search_ready=true');
  const match=async(game,filter)=>{const row=(await db.query('select sportmap.game_search_match_kind($1,$2::jsonb,$3::jsonb,$4,$5::jsonb,$6::jsonb) kind',[game.sportId,game.assessment?JSON.stringify(game.assessment):null,filter?JSON.stringify(filter):null,game.level??null,JSON.stringify(game.rawChoices??{}),JSON.stringify(game.brief??{})])).rows[0];assert.equal(row.kind,searchMatchKind(game,filter),JSON.stringify({game,filter}));return row.kind;};
  const candidates=[single,double,{...single,requirement:'any',min:undefined,max:undefined},{...single,requirement:'unknown',min:undefined,max:undefined},{...single,requirement:'newcomers',min:undefined,max:undefined},null];
  for(const assessment of candidates)for(const filter of [undefined,criteria,{...criteria,formatIds:['doubles']},{...criteria,includeUnclassified:true},{version:2,sportId:'badminton',formatIds:['singles']}])await match({sportId:'badminton',assessment,level:'competitive'},filter);
  await match({sportId:'badminton',assessment:{...single,sportId:'tennis'}},criteria);
  await match({sportId:'badminton',assessment:{...single,version:2}},criteria);
  await match({sportId:'badminton',assessment:{...single,systemVersion:2}},criteria);
  await match({sportId:'badminton',assessment:{...single,source:'external-unverified'}},criteria);
  const valid=[criteria,{...criteria,formatIds:['doubles','singles']},{version:2,sportId:'running',metrics:{paceMin:330}},{version:2,sportId:'billiards',disciplineId:'pool',level:{systemId:'sportmap.pool.self',systemVersion:1,source:'self',min:3,max:3}},{version:2,sportId:'pickleball',formatIds:['doubles'],level:{systemId:'dupr.entered',systemVersion:1,source:'external-unverified',min:3,max:4}}];
  const invalid=[{...criteria,formatIds:['singles','singles']},{...criteria,level:{...level,source:'verified'}},{...criteria,level:{...level,min:5,max:3}},{...valid[2],metrics:{paceMin:390,paceMax:330}},{...valid[3],disciplineId:undefined},{...valid[4],formatIds:undefined},{...criteria,purpose:null},{...criteria,metrics:null}];
  for(const value of [...valid,...invalid])assert.equal((await db.query('select sportmap.valid_game_search_criteria($1::jsonb) valid',[JSON.stringify(value)])).rows[0].valid,searchCriteriaSchema.safeParse(value).success,JSON.stringify(value));
  await match({sportId:'billiards',assessment:{...emptyAssessment('billiards'),disciplineId:'carom',formatId:'carom-3',requirement:'range',systemId:'sportmap.carom.self',systemVersion:1,source:'self',min:3,max:3}},valid[3]);
  await match({sportId:'running',brief:{pace_min:330,pace_max:420,distance_km:5}},valid[2]);
  const carom={...emptyAssessment('billiards'),disciplineId:'carom',formatId:'carom-3'};
  const caromMetrics={caromAverage:0.5,sampleGames:10};
  const caromCriteria={version:2,sportId:'billiards',disciplineId:'carom',metrics:caromMetrics};
  const assessmentFilter={assessment:{...carom,metrics:caromMetrics},includeUnclassified:false};
  for (const [metrics,expected] of [
    [caromMetrics,true],[{caromAverage:0.8,sampleGames:15},true],
    [{caromAverage:0.4,sampleGames:15},false],[{caromAverage:0.8,sampleGames:9},false],
  ]) {
    const assessment={...carom,metrics};
    assert.equal(await match({sportId:'billiards',assessment},caromCriteria),expected?'matched':null);
    assert.equal(matchesAssessment(assessment,assessmentFilter),expected);
    assert.equal((await db.query('select sportmap.sport_domain_matches($1,$2) value',
      [JSON.stringify(assessment),JSON.stringify(assessmentFilter)])).rows[0].value,expected);
  }
  assert.match(criteriaSummary(caromCriteria),/≥ 0\.5.*≥ 10/);
  const storedPresets = (await db.query(`select sport_id, preset_id, default_format, default_purpose
    from sportmap.session_preset_catalog where version=$1 order by sport_id,preset_id`, [sessionPresetVersion])).rows;
  const fromUi = [];
  for (const sport of sportDomains) {
   const empty = canonicalCriteria({version:2,sportId:sport.id});
   assert.equal(empty, undefined, sport.id);
   for (const preset of sessionPresets(sport.id,true,true).filter(item=>item.destination==='game')) {
    fromUi.push({sport_id:sport.id,preset_id:preset.id,default_format:preset.formatId,default_purpose:preset.purpose});
    const assessment = assessmentSchema.parse(presetAssessment(sport.id,preset));
    assert.equal(assessment.requirement, 'any', sport.id + ':' + preset.id);
    const open = {sportId:sport.id,assessment};
    const unknown = {sportId:sport.id,assessment:{...assessment,requirement:'unknown'}};
    const legacy = {sportId:sport.id,assessment:null,level:'competitive',rawChoices:{format:assessment.formatId}};
    for (const entry of [open,unknown,legacy]) assert.equal(await match(entry,empty),'matched');
    const rating = sport.systems.find(system => (!system.formats || system.formats.includes(preset.formatId))
      && (!system.disciplines || system.disciplines.includes(assessment.disciplineId)));
    if (rating) {
     const threshold = rating.levels?.[0].value ?? rating.min;
     const explicit = searchCriteriaSchema.parse({version:2,sportId:sport.id,disciplineId:assessment.disciplineId,
       formatIds:[assessment.formatId],level:{systemId:rating.id,systemVersion:rating.version,source:rating.source,min:threshold,max:threshold}});
     assert.equal(await match(open,explicit),'open');
     for (const previous of [unknown,legacy]) {
      assert.equal(await match(previous,explicit),null);
      assert.equal(await match(previous,{...explicit,includeUnclassified:true}),'unclassified');
     }
    }
   }
  }
  assert.deepEqual(fromUi.sort((a,b) => a.sport_id.localeCompare(b.sport_id) || a.preset_id.localeCompare(b.preset_id)), storedPresets);
  const host=randomUUID();await db.query('insert into auth.users(id) values($1)',[host]);
  for(const [id,assessment]of [['v2-single',single],['v2-double',double]])await db.query("insert into sportmap.games(id,sport_id,venue_id,starts_at,open_slots,level,title_vi,title_en,host_user_id,game_choices,sport_domain,fee_minor,status) values($1,'badminton','sample-thao-dien',now()+interval '1 day',3,'competitive',$1,$1,$2,$3::jsonb,$4::jsonb,0,'open')",[id,host,JSON.stringify({format:assessment.formatId}),JSON.stringify(assessment)]);
  const area={mode:'bounds',bounds:{west:101.8,south:7.8,east:116,north:23.5}};
  for(const [filter,wanted]of [[criteria,['v2-single','v2-double']],[{...criteria,formatIds:['doubles']},['v2-double']]]){
   const q=new PgDialect().sqlToQuery(discoverGamesQuery('VN',{area,sportId:'badminton',criteria:filter},new Date(),undefined,true));await db.exec('set role sportmap_discovery_reader');const rows=(await db.query(q.sql,q.params)).rows;assert.deepEqual(rows.map(r=>r.game.id).filter(id=>id.startsWith('v2-')).sort(),wanted.sort());await db.exec('reset role');
  }
  await assert.rejects(()=>db.query("update sportmap.games set game_choices='{\"format\":\"doubles\"}' where id='v2-single'"),/game_format_conflict/);
  const start=(await db.query("select to_char(starts_at at time zone 'Asia/Ho_Chi_Minh','YYYY-MM-DD HH24:MI') start from sportmap.games where id='v2-single'")).rows[0].start;
  await db.exec('set role authenticated');await db.query("select set_config('request.jwt.claim.sub',$1,false)",[host]);
  assert.equal((await db.query("select public.sportmap_reschedule_game_v2('v2-single',0,'sample-thao-dien',$1,$2::jsonb) result",[start,JSON.stringify(double)])).rows[0].result,'invalid');
  await db.exec('reset role');assert.equal((await db.query("select schedule_revision from sportmap.games where id='v2-single'")).rows[0].schedule_revision,0);
  const beforeRollback=(await db.query("select id,sport_domain,game_choices,schedule_revision from sportmap.games where id like 'v2-%' order by id")).rows;
  await db.exec(await readFile(new URL('../../../supabase/rollback/20261117000400_discovery_search_v2.sql',import.meta.url),'utf8'));
  await db.exec('set role anon');assert.equal((await db.query('select public.sportmap_search_capability() value')).rows[0].value.ready,false);await db.exec('reset role');
  assert.deepEqual((await db.query("select id,sport_domain,game_choices,schedule_revision from sportmap.games where id like 'v2-%' order by id")).rows,beforeRollback,'rollback disables readiness without mutating game data');
 }finally{await db.close();}
});
