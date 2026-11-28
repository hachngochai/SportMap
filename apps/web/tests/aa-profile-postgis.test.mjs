import test from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {readFile} from 'node:fs/promises';
import {initializeDatabase,newDatabase} from './fixtures/db.mjs';
import {playCell} from '../src/modules/players/play-area.ts';

test('AA public policy is opt-in, preserves private/anonymous profiles and revalidates projection/contact under hide/block',async()=>{
 const db=newDatabase(),cell=playCell({lng:106.71,lat:10.79});
 const root=async()=>db.exec('reset role');
 const actor=async id=>{await root();await db.exec('set role authenticated');await db.query("select set_config('request.jwt.claim.sub',$1,false)",[id]);};
 const rpc=async(name,args=[])=> (await db.query(`select public.${name}(${args.map((_,i)=>'$'+(i+1)).join(',')}) value`,args)).rows[0].value;
 const user=async mode=>{const id=randomUUID();await root();await db.query('insert into auth.users(id,email) values($1,$2)',[id,id+'@example.test']);await actor(id);assert.equal(await rpc('sportmap_save_discovery_profile_v2',['ho-chi-minh-city',mode,'weekend','social',['badminton'],'SECRET HOME','Tên công khai','Giới thiệu','{}',cell,'{}']),'saved');await root();return {id,profile:(await db.query('select id from sportmap.player_profiles where user_id=$1',[id])).rows[0].id};};
 try{
  await initializeDatabase(db);
  const viewer=await user('profile'),named=await user('profile'),hidden=await user('hidden'),anonymous=await user('area');
  await actor(viewer.id);assert.deepEqual(await rpc('sportmap_aa_capability'),{version:1,domainVersion:1,timeVersion:1,ready:false});
  assert.equal(await rpc('sportmap_public_player_profile',[named.profile]),null);
  await root();await db.exec('update sportmap.aa_capability set ready=true,profile_policy=true');await actor(viewer.id);
  const scan=await rpc('sportmap_find_players_in_area_v2',['VN','badminton',cell,1,null,null,null]);
  assert.equal(scan.status,'ok');assert.equal(scan.players.length,1);assert.equal(scan.players[0].id,named.profile);assert.equal(scan.players[0].publicProfile,true);
  const projection=await rpc('sportmap_public_player_profile',[named.profile]);
  assert.equal(projection.name,'Tên công khai');assert.equal(projection.sports[0].id,'badminton');
  assert.doesNotMatch(JSON.stringify(projection),/SECRET HOME|example.test|user_id|play_cell|email|settings|latitude|longitude/);
  assert.equal(await rpc('sportmap_public_player_profile',[hidden.profile]),null);assert.equal(await rpc('sportmap_public_player_profile',[anonymous.profile]),null);
  await root();await db.exec("update sportmap.player_discovery_grants set expires_at=now()-interval '1 day'");await actor(viewer.id);
  assert.equal(await rpc('sportmap_invite_player',[named.profile,'badminton']),'sent');
  await actor(named.id);assert.equal(await rpc('sportmap_save_discovery_profile_v2',['ho-chi-minh-city','hidden','weekend','social',['badminton'],'SECRET HOME','Tên công khai','Giới thiệu','{}',cell,'{}']),'saved');
  await actor(viewer.id);assert.equal(await rpc('sportmap_public_player_profile',[named.profile]),null);assert.equal(await rpc('sportmap_invite_player',[named.profile,'badminton']),'unavailable');
  const stale=await rpc('sportmap_start_direct_chat',[null,named.profile,'badminton',null,randomUUID()]);assert.equal(stale.status,'unavailable');
  await root();await db.query('update sportmap.player_profiles set visible=true,disclose_profile=true where user_id=$1',[named.id]);await db.query("update sportmap.player_invites set status='blocked' where least(sender_id,recipient_id)=least($1::uuid,$2::uuid) and greatest(sender_id,recipient_id)=greatest($1::uuid,$2::uuid)",[viewer.id,named.id]);
  await actor(viewer.id);assert.equal(await rpc('sportmap_public_player_profile',[named.profile]),null);assert.equal(await rpc('sportmap_invite_player',[named.profile,'badminton']),'unavailable');
  await root();await db.exec('set role anon');await assert.rejects(rpc('sportmap_public_player_profile',[named.profile]),/permission denied/);
  await root();await db.exec(await readFile(new URL('../../../supabase/rollback/20261117000100_aa_profile_policy.sql',import.meta.url),'utf8'));
  assert.equal((await db.query('select visible,disclose_profile from sportmap.player_profiles where user_id=$1',[hidden.id])).rows[0].visible,false);
  assert.equal((await db.query('select count(*)::int n from sportmap.player_profiles')).rows[0].n>=4,true);
 }finally{await db.close();}
});

test('profile render snapshot preserves current access, contact and shell data across migration and rollback',async()=>{
 const db=newDatabase(),cell=playCell({lng:106.71,lat:10.79});
 const root=()=>db.exec('reset role');
 const actor=async id=>{
  await root();
  await db.exec('set role authenticated');
  await db.query("select set_config('request.jwt.claim.sub',$1,false), set_config('request.jwt.claims',$2,false)",
    [id,JSON.stringify({sub:id,session_id:id})]);
 };
 const scalar=async(sql,args=[])=> (await db.query(sql,args)).rows[0].value;
 const snapshot=(id, onboarding=true)=>scalar(
  "select public.sportmap_player_profile_page($1,'VN',$2) value",[id,onboarding]);
 const shell=(avatar=true, preferences=true)=>scalar("select public.sportmap_my_web_shell($1,$2) value",[avatar,preferences]);
 const profile=(mode,sport)=>scalar(
  "select public.sportmap_save_discovery_profile_v2('ho-chi-minh-city',$1,'weekend','social',array[$2::text],$3,$4,'Giới thiệu','{}',$5,'{}') value",
  [mode,sport,"Private area fixture","Người chơi kiểm thử",cell]);
 const sqlFile=(folder)=>readFile(new URL("../../../supabase/"+folder+"/20261122000300_profile_render_reads.sql",import.meta.url),"utf8");
 try{
  await initializeDatabase(db,{through:"20261122000200"});
  const viewer=randomUUID(),target=randomUUID(),newcomer=randomUUID();
  for(const id of [viewer,target,newcomer]){
   await db.query('insert into auth.users(id,email) values($1,$2)',[id,id+'@example.test']);
   await db.query('insert into auth.sessions(id,user_id) values($1,$1)',[id]);
  }
  await actor(viewer);
  assert.equal(await profile("area","badminton"),"saved");
  await actor(target);
  assert.equal(await profile("profile","badminton"),"saved");
  await root();
  const targetProfile=await scalar('select id value from sportmap.player_profiles where user_id=$1',[target]);
  await db.exec(await sqlFile("migrations"));
  await actor(viewer);
  assert.deepEqual(await snapshot(targetProfile),{status:"not_ready"});
  await root();
  await db.exec('update sportmap.aa_capability set ready=true,profile_policy=true; update sportmap.v6_capability set enabled=true; update sportmap.countries set core_features_enabled=true where code=\'VN\'');
  await db.query('insert into sportmap.administrators(user_id) values($1)',[viewer]);
  await db.query("insert into sportmap.moderators(user_id,country_code) values($1,'VN')",[viewer]);
  await actor(viewer);
  const previous=await scalar('select public.sportmap_public_player_profile($1) value',[targetProfile]);
  const projection={...previous};
  delete projection.trust;
  const visible=await snapshot(targetProfile);
  assert.deepEqual(visible.profile,projection);
  assert.deepEqual(visible.contactSports,["badminton"]);
  assert.equal(visible.labels[0].id,"badminton");
  assert.equal(visible.canOnboard,false);
  assert.doesNotMatch(JSON.stringify(visible),/Private area fixture|play_cell|example\.test|user_id/);
  const withPreferences=await shell();
  assert.equal(withPreferences.admin,true);
  assert.equal(withPreferences.moderator,true);
  assert.equal(withPreferences.hasAvatar,false);
  assert.equal(withPreferences.displayName,"Người chơi kiểm thử");
  assert.deepEqual(withPreferences.preferences,await scalar("select public.sportmap_v6_my_preferences() value"));
  assert.equal((await shell(false,false)).preferences,null);
  await actor(newcomer);
  assert.equal((await shell()).admin,false);
  assert.equal((await shell()).displayName,"");
  assert.deepEqual((await snapshot(targetProfile)).contactSports,[]);
  assert.equal((await snapshot(targetProfile)).canOnboard,true);
  assert.equal((await snapshot(targetProfile,false)).canOnboard,false);
  await root();
  await db.exec('update sportmap.v6_capability set enabled=false');
  await actor(newcomer);
  assert.equal((await snapshot(targetProfile)).canOnboard,false);
  await root();
  await db.query("update sportmap.player_profiles set visible=false where user_id=$1",[target]);
  await actor(viewer);
  assert.equal(await snapshot(targetProfile),null);
  await root();
  await db.query("update sportmap.player_profiles set visible=true where user_id=$1",[target]);
  await db.query("insert into sportmap.player_invites(sender_id,recipient_id,sport_id,status) values($1,$2,'badminton','blocked')",[target,viewer]);
  await actor(viewer);
  assert.equal(await snapshot(targetProfile),null);
  await root();
  await db.exec("delete from sportmap.player_invites; update sportmap.countries set player_discovery_enabled=false where code='VN'");
  await actor(viewer);
  assert.equal(await snapshot(targetProfile),null);
  await root();
  await db.exec("update sportmap.countries set player_discovery_enabled=true where code='VN'");
  await db.query("update auth.sessions set not_after=now()-interval '1 second' where id=$1",[viewer]);
  await actor(viewer);
  assert.deepEqual(await snapshot(targetProfile),{status:"forbidden"});
  await root();
  await db.query("update auth.sessions set not_after=null where id=$1",[viewer]);
  await db.query("insert into sportmap.account_restrictions(user_id,reason) values($1,'Fixture')",[viewer]);
  await actor(viewer);
  assert.equal(await shell(),null);
  assert.deepEqual(await snapshot(targetProfile),{status:"restricted"});
  await root();
  for(const role of ["anon","sportmap_discovery_reader"]){
   await db.exec("set role "+role);
   await assert.rejects(shell(),/permission denied/);
   await assert.rejects(snapshot(targetProfile),/permission denied/);
   await root();
  }
  await db.exec(await sqlFile("rollback"));
  assert.equal(await scalar("select count(*)::int value from sportmap.player_profiles where user_id in ($1,$2)",[viewer,target]),2);
  await actor(newcomer);
  assert.equal((await scalar('select public.sportmap_public_player_profile($1) value',[targetProfile])).id,targetProfile);
 }finally{await db.close();}
});
