import assert from 'node:assert/strict';
import {test} from 'node:test';
import {randomUUID} from 'node:crypto';
import {readFile} from 'node:fs/promises';
import {initializeDatabase,newDatabase} from './fixtures/db.mjs';
test('admin claims bind verified identity, reject escalation, enforce restrictions and audit operations',async()=>{
 const db=newDatabase();try{
 await initializeDatabase(db);
 const owner=randomUUID(),ordinary=randomUUID(),otherAdmin=randomUUID();
 for(const id of [owner,ordinary,otherAdmin])await db.query('insert into auth.users(id,email,email_confirmed_at) values($1,$2,now())',[id,id+'@example.test']);
 await db.query("insert into sportmap.admin_invitations values($1,now()+interval '7 days')",[owner+'@example.test']);
 async function actor(id){await db.exec('reset role;set role authenticated');await db.query("select set_config('request.jwt.claim.sub',$1,false)",[id]);}
 async function rpc(name,args=[]){return(await db.query('select public.'+name+'('+args.map((_,i)=>'$'+(i+1)).join(',')+') as value',args)).rows[0].value;}
 await actor(ordinary);assert.equal(await rpc('sportmap_claim_admin_invitation'),false);assert.equal(await rpc('sportmap_is_admin'),false);
 await assert.rejects(db.query("select * from sportmap.administrators"),/permission denied/);
 await assert.rejects(rpc('sportmap_admin_panel',['users','',1]),/Admin access required/);
 assert.equal(await rpc('sportmap_admin_change',['suspend_user',owner,'Valid reason for restriction','VN',null]),'forbidden');
 await actor(owner);assert.equal(await rpc('sportmap_claim_admin_invitation'),true);assert.equal(await rpc('sportmap_claim_admin_invitation'),true);
 await db.exec('reset role');await assert.rejects(db.query('delete from auth.users where id=$1',[owner]),/Transfer platform administration/);await actor(owner);
 assert.equal(await rpc('sportmap_admin_change',['suspend_user',owner,'Cannot suspend own account','VN',null]),'protected');
 assert.equal(await rpc('sportmap_admin_change',['grant_moderator',ordinary,'Assign Vietnam moderation duties','VN',null]),'saved');
 assert.equal(await rpc('sportmap_admin_change',['suspend_user',ordinary,'Repeated spam after warning','VN',null]),'saved');
 await actor(ordinary);assert.equal(await rpc('sportmap_account_access'),false);
 await db.query("select set_config('request.path','/rpc/sportmap_my_player_profile',false)");
 await assert.rejects(rpc('sportmap_pre_request'),/account restricted/);
 await db.query("select set_config('request.path','rpc/sportmap_delete_my_account',false)");await rpc('sportmap_pre_request');
 await actor(owner);assert.equal(await rpc('sportmap_admin_change',['restore_user',ordinary,'Appeal checked and restriction lifted','VN',null]),'saved');
 const users=await rpc('sportmap_admin_panel',['users',ordinary,1]);assert.equal(users.rows.length,1);assert.deepEqual(users.rows[0].countries,['VN']);
 await db.exec('reset role');
 await db.query("update sportmap.games set status='cancelled',cancellation_reason='other' where venue_id='sample-thao-dien' and status in ('open','closed') and starts_at>now()");
 const game='admin-'+randomUUID();await db.query("insert into sportmap.games(id,sport_id,venue_id,title_vi,title_en,starts_at,open_slots,level,fee_minor,status,host_user_id) values($1,'badminton','sample-thao-dien','Test','Test',now()+interval '2 hours',4,'all',0,'open',$2)",[game,ordinary]);
 await db.query('insert into sportmap.administrators(user_id) values($1)',[otherAdmin]);
 await actor(owner);
 assert.equal(await rpc('sportmap_admin_change',['suspend_user',otherAdmin,'Protect other platform administrator','VN',null]),'protected');
 assert.equal(await rpc('sportmap_admin_change',['hide_venue','sample-thao-dien','Venue must have no upcoming games','VN',null]),'conflict');
 assert.equal(await rpc('sportmap_admin_change',['cancel_game',game,'Game reported as fraudulent listing','VN',99]),'stale');
 assert.equal(await rpc('sportmap_admin_change',['cancel_game',game,'Game reported as fraudulent listing','VN',0]),'saved');
 assert.equal(await rpc('sportmap_admin_change',['hide_venue','sample-thao-dien','Venue temporarily closed for review','VN',null]),'saved');
 assert.equal(await rpc('sportmap_admin_change',['restore_venue','sample-thao-dien','Venue review completed and reopened','VN',null]),'saved');
 const audit=await rpc('sportmap_admin_panel',['audit','',1]);assert.ok(audit.rows.length>=7);assert.ok(audit.rows.every(row=>row.reason.length>=10));
 await actor(ordinary);assert.equal(await rpc('sportmap_account_access'),true);
 await db.exec('reset role');await db.query('update auth.users set email=$1 where id=$2',['changed@example.test',owner]);
 await actor(owner);assert.equal(await rpc('sportmap_is_admin'),true,'Roles bind user id after claim');
 }finally{await db.close();}
});
test('V2 admin aggregates and server filters preserve legacy APIs and roll back without data loss',async()=>{
 const db=newDatabase();try{
 await initializeDatabase(db);const owner=randomUUID(),other=randomUUID();
 await db.query('insert into auth.users(id,email,email_confirmed_at) values($1,$2,now()),($3,$4,null)',[owner,'owner@example.test',other,'pending@example.test']);
 await db.query('insert into sportmap.administrators(user_id) values($1)',[owner]);
 await db.query("insert into sportmap.moderators(user_id,country_code) values($1,'VN')",[other]);
 for(const status of ['open','closed'])await db.query("insert into sportmap.games(id,sport_id,venue_id,title_vi,title_en,starts_at,open_slots,level,fee_minor,status,host_user_id) values($1,'badminton','sample-thao-dien',$2,$2,now()+interval '2 hours',4,'all',0,$3,$4)",['v2-filter-'+status,'v2-filter '+status,status,owner]);
 await db.exec('set role anon');
 await assert.rejects(db.query("select public.sportmap_admin_records_v2('users','',1,'all','name')"),/permission denied/);
 await db.exec('reset role');
 await db.exec('set role authenticated');await db.query("select set_config('request.jwt.claim.sub',$1,false)",[other]);
 await assert.rejects(db.query("select public.sportmap_admin_overview_v2(7)"),/Admin access required/);
 await assert.rejects(db.query("select public.sportmap_admin_records_v2('users','',1,'all','name')"),/Admin access required/);
 await db.query("select set_config('request.jwt.claim.sub',$1,false)",[owner]);
 const result=(await db.query("select public.sportmap_admin_list_v2('users','',1,'unverified') as value")).rows[0].value;
 assert.equal(result.rows.length,1);assert.equal(result.rows[0].id,other);assert.equal(result.has_more,false);
 const dashboard=(await db.query('select public.sportmap_admin_overview_v2(7) as value')).rows[0].value;
 assert.equal(dashboard.users,2);assert.equal(dashboard.days,7);assert.ok(Array.isArray(dashboard.schedule));assert.ok(Array.isArray(dashboard.recent));
 assert.equal(dashboard.can_moderate,false,'Platform admin does not inherit country moderation');
 assert.ok((await db.query("select public.sportmap_admin_panel('users','',1) as value")).rows[0].value.rows.length===2);
 await db.exec('reset role');for(let i=0;i<28;i++)await db.query('insert into auth.users(id,email) values($1,$2)',[randomUUID(),'page-'+i+'@example.test']);await db.exec('set role authenticated');
 const first=(await db.query("select public.sportmap_admin_list_v2('users','',1,'all') as value")).rows[0].value;
 const next=(await db.query("select public.sportmap_admin_list_v2('users','',2,'all') as value")).rows[0].value;
 assert.equal(first.rows.length,25);assert.equal(first.has_more,true);assert.equal(next.rows.length,5);assert.equal(next.has_more,false);
 const sorted=(await db.query("select public.sportmap_admin_records_v2('users','page-',1,'all','name') as value")).rows[0].value;
 assert.equal(sorted.rows.length,25);assert.equal(sorted.has_more,true);
 assert.deepEqual(sorted.rows.map(row=>row.email),[...sorted.rows.map(row=>row.email)].sort());
 const open=(await db.query("select public.sportmap_admin_records_v2('games','v2-filter',1,'upcoming_open','oldest') as value")).rows[0].value;
 assert.equal(open.rows.length,1);assert.equal(open.rows[0].id,'v2-filter-open');
 assert.ok(open.rows.every(row=>row.status==='open'&&Date.parse(row.starts_at)>Date.now()));
 assert.deepEqual(open.rows.map(row=>row.starts_at),[...open.rows.map(row=>row.starts_at)].sort());
 await assert.rejects(db.query("select public.sportmap_admin_records_v2('users','',1,'all','injected')"),/invalid_parameter_value/);
 await db.exec('reset role;create schema supabase_migrations;create table supabase_migrations.schema_migrations(version text)');
 await db.exec(await readFile(new URL('../../../supabase/rollback/20261115000400_admin_v2_records.sql',import.meta.url),'utf8'));
 await db.exec(await readFile(new URL('../../../supabase/rollback/20261115000300_admin_v2.sql',import.meta.url),'utf8'));
 assert.equal((await db.query('select count(*)::int as n from auth.users')).rows[0].n,30);
 await db.exec('set role authenticated');assert.equal((await db.query('select public.sportmap_is_admin() as value')).rows[0].value,true);
 }finally{await db.close();}
});
