import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import postgres from "postgres";
import path from "node:path";
import { configPath, readJson, validateConfig, privateJson, qaRoot } from "./lib.mjs";

const config=validateConfig(await readJson(configPath));
assert.equal(config.target,"local","Direct contact concurrency tests refuse hosted databases");
const db=postgres(config.adminDatabaseUrl,{max:10,connect_timeout:10,onnotice(){}});
const runId="qa-contact-"+randomUUID();
const actors=Array.from({length:13},()=>randomUUID()),games=[];
const manifest=path.join(qaRoot,"local","direct-contact-manifest.json");
const connections=new Set();
async function save(status){await privateJson(manifest,{owner:config.owner,target:"local",runId,actors,games,status});}
async function call(actor,name,args){return db.begin(async tx=>{
 connections.add((await tx`select pg_backend_pid() as pid`)[0].pid);
 await tx.unsafe('set local role authenticated');
 await tx`select set_config('request.jwt.claim.sub',${actor},true),set_config('request.jwt.claims',${JSON.stringify({sub:actor,role:'authenticated'})},true)`;
 return(await tx.unsafe(`select public.${name}(${args.map((_,i)=>'$'+(i+1)).join(',')}) as value`,args))[0].value;
});}
const start=(actor,id)=>call(actor,'sportmap_start_direct_chat',[id,null,null,null,randomUUID()]);
const send=(actor,id,text)=>call(actor,'sportmap_send_player_message',[id,text,randomUUID()]);
async function game(host,venue){const id='game-'+randomUUID();games.push(id);await save('running');await db`
 insert into sportmap.games(id,sport_id,venue_id,title_vi,title_en,starts_at,open_slots,level,fee_minor,status,host_user_id)
 values(${id},'badminton',${venue},'QA liên hệ riêng','QA direct contact',now()+interval '2 hours',2,'all',0,'open',${host})`;return id;}
try {
 await save('running');
 assert.ok((await db`select to_regprocedure('public.sportmap_start_direct_chat(text,uuid,text,text,uuid)') as fn`)[0].fn,'Apply the new migration to the isolated local QA stack first');
 for(const id of actors)await db`insert into auth.users(id,raw_app_meta_data) values(${id},${{owner:config.owner,runId}})`;
 const [{id:venue}]=await db`select v.id from sportmap.venues v join sportmap.cities c on c.id=v.city_id
  join sportmap.venue_sports s on s.venue_id=v.id and s.sport_id='badminton' where v.is_public and c.country_code='VN' order by v.id limit 1`;
 const firstGame=await game(actors[0],venue);
 const duplicate=await Promise.all([start(actors[1],firstGame),start(actors[1],firstGame)]);
 assert.ok(duplicate.every(r=>r.status==='opened'));assert.equal(duplicate[0].id,duplicate[1].id);
 assert.ok(connections.size>=2,'Concurrency requires independent PostgreSQL connections');
 const chat=duplicate[0].id;
 const openers=await Promise.all([send(actors[1],chat,'Lời mở đầu A'),send(actors[1],chat,'Lời mở đầu B')]);
 assert.deepEqual(openers.sort(),['saved','unavailable']);
 assert.equal(Number((await db`select count(*) as n from sportmap.player_messages where invite_id=${chat}`)[0].n),1);
 console.log('PASS PostgreSQL: parallel starts reuse one pair; concurrent openers store exactly one message');

 const secondGame=await game(actors[2],venue);
 const opposite=await Promise.all([start(actors[0],secondGame),start(actors[2],firstGame)]);
 assert.equal(opposite[0].id,opposite[1].id);assert.deepEqual(opposite.map(r=>r.status).sort(),['existing','opened']);
 console.log('PASS PostgreSQL: opposite-direction requests share one conversation without deadlock');

 assert.equal(await call(actors[0],'sportmap_answer_player_invite',[chat,'accepted']),'saved');
 const race=await Promise.all([send(actors[1],chat,'Trả lời đồng thời với chặn'),call(actors[0],'sportmap_answer_player_invite',[chat,'blocked'])]);
 assert.ok(['saved','unavailable'].includes(race[0]));assert.equal(race[1],'saved');
 assert.equal(await call(actors[1],'sportmap_player_thread_page',[chat,null]),null);
 assert.equal(await send(actors[1],chat,'Sau khi chặn'),'unavailable');
 console.log('PASS PostgreSQL: blocking races with replies and denies every subsequent read/send');

 const targets=[];for(const id of actors.slice(4))targets.push(await game(id,venue));
 const capped=await Promise.all(targets.map(id=>start(actors[3],id)));
 assert.equal(capped.filter(r=>r.status==='opened').length,8);assert.equal(capped.filter(r=>r.status==='limited').length,1);
 console.log('PASS PostgreSQL: nine parallel contact attempts respect the shared eight-request daily limit');
 await save('passed');
} finally {
 try {
   await db`delete from sportmap.games where id=any(${games}::text[])`;
   await db`delete from auth.users where id=any(${actors}::uuid[]) and raw_app_meta_data->>'runId'=${runId}`;
   assert.equal(Number((await db`select count(*) as n from auth.users where raw_app_meta_data->>'runId'=${runId}`)[0].n),0);
   await save('cleaned');console.log('PASS cleanup: zero owned users or games remain');
 } finally {await db.end();}
}
