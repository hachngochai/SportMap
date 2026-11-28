import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { before, after, test } from "node:test";
import { initializeDatabase, newDatabase } from "./fixtures/db.mjs";
import { playCell } from "../src/modules/players/play-area.ts";

const db=newDatabase();
before(()=>initializeDatabase(db));after(()=>db.close());
async function admin(){await db.exec("reset role");}
async function actor(id){await db.exec("reset role; set role authenticated");await db.query("select set_config('request.jwt.claim.sub',$1,false)",[id]);}
async function rpc(name,args=[]){return(await db.query(`select public.${name}(${args.map((_,i)=>'$'+(i+1)).join(',')}) as value`,args)).rows[0].value;}
async function users(n){await admin();const ids=Array.from({length:n},()=>randomUUID());for(const id of ids)await db.query("insert into auth.users(id) values($1)",[id]);return ids;}
async function game(host){await admin();const id='contact-'+randomUUID();await db.query(`insert into sportmap.games(id,sport_id,venue_id,title_vi,title_en,starts_at,open_slots,level,fee_minor,status,host_user_id)
 values($1,'badminton','sample-thao-dien','Kèo hỏi trước','Contact test',now()+interval '2 hours',2,'all',0,'open',$2)`,[id,host]);return id;}
const start=(id,request=randomUUID(),message=null)=>rpc('sportmap_start_direct_chat',[id,null,null,message,request]);
const thread=id=>rpc('sportmap_player_thread_page',[id,null]);
const send=(id,text,request=randomUUID())=>rpc('sportmap_send_player_message',[id,text,request]);

test('contact a host without profiles or a participation; one opener then consent; no group access',async()=>{
 const [host,player,outsider]=await users(3),id=await game(host);await actor(player);
 const opened=await start(id);assert.equal(opened.status,'opened');const chat=opened.id;
 assert.equal((await thread(chat)).can_open,true);
 const request=randomUUID();assert.equal(await send(chat,'Cho mình hỏi trình độ của buổi này?',request),'saved');
 assert.equal(await send(chat,'Cho mình hỏi trình độ của buổi này?',request),'saved');
 assert.equal(await send(chat,'Gửi thêm khi chưa đồng ý'),'unavailable');
 assert.equal(await rpc('sportmap_can_use_game_chat',[id]),false);
 assert.equal((await thread(chat)).can_send,false);
 await actor(outsider);assert.equal(await thread(chat),null);assert.equal(await send(chat,'Đọc trộm'),'unavailable');
 assert.equal(await rpc('sportmap_answer_player_invite',[chat,'accepted']),'unavailable');
 await actor(host);const incoming=await thread(chat);assert.equal(incoming.incoming,true);assert.equal(incoming.page.messages.length,1);
 assert.equal(await send(chat,'Trả lời chưa đồng ý'),'unavailable');
 const inbox=(await db.query('select * from public.sportmap_my_conversations()')).rows;
 assert.ok(inbox.some(row=>row.thread_id===chat&&row.kind==='request'));
 const notices=await rpc('sportmap_notifications_page',[null]);assert.ok(JSON.stringify(notices).includes('/players/chat/'+chat));
 assert.equal(await rpc('sportmap_answer_player_invite',[chat,'accepted']),'saved');
 assert.equal(await send(chat,'Buổi này chào đón người mới.'),'saved');
 await actor(player);assert.equal((await thread(chat)).page.messages.length,2);assert.equal((await thread(chat)).can_send,true);
 assert.equal(await rpc('sportmap_can_use_game_chat',[id]),false);
 assert.ok(!JSON.stringify(await thread(chat)).includes(host));
});

test('block closes reads, replies and attempts through another game; reports work for pending openers',async()=>{
 const [host,player,outsider]=await users(3),id=await game(host),other=await game(host);await actor(player);
 const {id:chat}=await start(id);assert.equal(await send(chat,'Câu hỏi thử'),'saved');
 await actor(host);const message=(await thread(chat)).page.messages[0].id;
 assert.equal(await rpc('sportmap_report_direct_message',[message,'spam']),'saved');
 await actor(outsider);assert.equal(await rpc('sportmap_report_direct_message',[message,'spam']),'unavailable');
 await actor(host);assert.equal(await rpc('sportmap_answer_player_invite',[chat,'blocked']),'saved');
 assert.equal(await thread(chat),null);await actor(player);assert.equal(await thread(chat),null);
 assert.equal(await send(chat,'Bị chặn'),'unavailable');assert.equal((await start(other)).status,'unavailable');
 await admin();const evidence=(await db.query('select evidence from sportmap.safety_reports where target_id=$1',[message])).rows[0].evidence;
 assert.equal(evidence,'Câu hỏi thử');
});

test('self, anonymous caller, ended/cancelled/private games and disabled chat cannot open contact',async()=>{
 const [host,player]=await users(2),id=await game(host);await actor(host);assert.equal((await start(id)).status,'unavailable');
 await actor('');assert.equal((await start(id)).status,'forbidden');
 await actor(player);assert.equal((await start('missing-game')).status,'unavailable');
 for(const statement of ["update sportmap.games set status='cancelled' where id=$1","update sportmap.games set status='open',starts_at=now()-interval '1 minute' where id=$1"]){
   await admin();await db.query(statement,[id]);await actor(player);assert.equal((await start(id)).status,'unavailable');
 }
 await admin();await db.query("update sportmap.games set starts_at=now()+interval '1 hour' where id=$1",[id]);
 await db.query("insert into sportmap.venues(id,city_id,name,area,point,is_public) select $1,city_id,'Sân riêng',area,point,false from sportmap.venues where id='sample-thao-dien'",['private-'+id]);
 await db.query('update sportmap.games set venue_id=$1 where id=$2',['private-'+id,id]);await actor(player);
 assert.equal((await start(id)).status,'unavailable');
 await admin();await db.query("update sportmap.games set venue_id='sample-thao-dien' where id=$1",[id]);
 await db.exec("update sportmap.countries set game_chat_enabled=false where code='VN'");await actor(player);
 assert.equal((await start(id)).status,'unavailable');await admin();await db.exec("update sportmap.countries set game_chat_enabled=true where code='VN'");
});

test('rejected requests respect cooldown, renew with a fresh opener and honor notification preferences',async()=>{
 const [host,player]=await users(2),id=await game(host);await actor(player);const first=await start(id);
 await admin();await db.query('insert into sportmap.notification_preferences(user_id,messages) values($1,false)',[host]);
 await actor(player);assert.equal(await send(first.id,'Lời nhắn cũ'),'saved');
 await admin();assert.equal((await db.query("select count(*)::int as n from sportmap.user_notifications where recipient_id=$1 and target_path=$2",[host,'/players/chat/'+first.id])).rows[0].n,0);
 await actor(host);assert.equal(await rpc('sportmap_answer_player_invite',[first.id,'declined']),'saved');
 await actor(player);assert.equal((await start(id)).status,'unavailable');
 await admin();await db.query("update sportmap.player_invites set created_at=now()-interval '8 days' where id=$1",[first.id]);
 await db.query('update sportmap.notification_preferences set messages=true where user_id=$1',[host]);
 await actor(player);const renewed=await start(id);assert.equal(renewed.status,'opened');assert.notEqual(renewed.id,first.id);
 assert.equal(await thread(first.id),null);assert.equal((await thread(renewed.id)).can_open,true);
 assert.equal(await send(renewed.id,'Câu hỏi mới'),'saved');
 await actor(host);assert.deepEqual((await thread(renewed.id)).page.messages.map(m=>m.text),['Câu hỏi mới']);
 assert.ok(JSON.stringify(await rpc('sportmap_notifications_page',[null])).includes('/players/chat/'+renewed.id));
});

test('bounded requests and expiry; retry never creates a second pair or opener',async()=>{
 const [player,...hosts]=await users(10);const games=[];for(const host of hosts)games.push(await game(host));
 await actor(player);const first=await start(games[0]);assert.equal((await start(games[0])).id,first.id);
 const request=randomUUID();assert.equal(await send(first.id,'Một lời nhắn',request),'saved');
 assert.equal(await send(first.id,'Nội dung khác',request),'invalid');
 for(const id of games.slice(1,8))assert.equal((await start(id)).status,'opened');
 assert.equal((await start(games[8])).status,'limited');
 await admin();await db.query("update sportmap.player_invites set created_at=now()-interval '8 days' where id=$1",[first.id]);
 await actor(hosts[0]);assert.equal(await thread(first.id),null);assert.equal(await rpc('sportmap_answer_player_invite',[first.id,'accepted']),'unavailable');
 await actor(player);assert.equal(await send(first.id,'Quá hạn'),'unavailable');
});

test('Finder messaging retains grant, group, anonymity and expiry checks; typing after a valid click can take longer',async()=>{
 const ids=await users(5),cell=playCell({lng:106.711,lat:10.791});
 for(const [index,id] of ids.entries()){
  await actor(id);assert.equal(await rpc('sportmap_save_discovery_profile',['ho-chi-minh-city',index===0?'profile':'area','weekend','social',['badminton'],'','','','{}',cell]),'saved');
 }
 await actor(ids[0]);let found=await rpc('sportmap_find_players_in_area_v2',['VN','badminton',cell,3,null,null,null]);
 assert.ok(found.players.length>=1);const target=found.players[0];assert.equal(target.anonymous,true);
 const opened=await rpc('sportmap_start_direct_chat',[null,target.id,'badminton',null,randomUUID()]);assert.equal(opened.status,'opened');
 await admin();await db.exec("update sportmap.player_discovery_grants set expires_at=now()-interval '1 minute'");
 await actor(ids[0]);assert.equal(await send(opened.id,'Chào bạn, cùng chơi nhé?'),'saved');
 assert.equal((await thread(opened.id)).alias,'Bạn chơi ẩn danh');
 assert.equal((await rpc('sportmap_start_direct_chat',[null,randomUUID(),'badminton',null,randomUUID()])).status,'unavailable');
 assert.equal((await rpc('sportmap_start_direct_chat',[null,target.id,'badminton',null,randomUUID()])).status,'unavailable');
 const payload=JSON.stringify(await thread(opened.id));for(const id of ids.slice(1))assert.ok(!payload.includes(id));
});

test('tables stay private and Auth deletion cleans a contact without a public profile',async()=>{
 const [host,player]=await users(2),id=await game(host);await actor(player);const {id:chat}=await start(id);await send(chat,'Lời nhắn xóa thử');
 for(const table of ['sportmap.player_invites','sportmap.player_messages'])await assert.rejects(()=>db.query('select * from '+table));
 await admin();assert.equal((await db.query("select has_function_privilege('anon','public.sportmap_start_direct_chat(text,uuid,text,text,uuid)','EXECUTE') as allowed")).rows[0].allowed,false);
 await db.query('delete from auth.users where id=$1',[player]);
 assert.equal((await db.query('select count(*)::int as n from sportmap.player_invites where id=$1',[chat])).rows[0].n,0);
 assert.equal((await db.query('select count(*)::int as n from sportmap.player_messages where invite_id=$1',[chat])).rows[0].n,0);
});
