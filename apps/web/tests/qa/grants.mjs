import assert from "node:assert/strict";
import {rpc} from "./lib.mjs";
export async function testDiscoveryGrants(state,{actor,db}){
 const a=await actor(36),b=await actor(37),c=await actor(38);
 const ids=state.manifest.actors.slice(36,41).map(p=>p.uuid);
 await db.query("update sportmap.player_profiles set visible=true,disclose_profile=true,play_cell='v1:14333:4786',play_style='beginner-friendly' where user_id=any($1::uuid[])",[ids]);
 const profiles=await db.query("select id,user_id from sportmap.player_profiles where user_id=any($1::uuid[])",[[b.actor.uuid,c.actor.uuid]]);
 const target=profiles.find(p=>p.user_id===b.actor.uuid).id,expiryTarget=profiles.find(p=>p.user_id===c.actor.uuid).id;
 assert.equal(await rpc(a,"sportmap_invite_player",{target_profile:target,target_sport:"badminton"}),"unavailable");
 const result=await rpc(a,"sportmap_find_players_in_area",{country:"VN",target_sport:"badminton",search_cell:"v1:14333:4786",radius_km:1,target_level:"intermediate",target_time:"weekend",target_style:"beginner-friendly"});
 assert.equal(result.status,"ok");assert.ok(result.players.some(p=>p.id===target));
 assert.equal(await rpc(a,"sportmap_invite_player",{target_profile:target,target_sport:"badminton"}),"sent");
 assert.equal(await rpc(a,"sportmap_invite_player",{target_profile:target,target_sport:"badminton"}),"existing");
 const [invite]=await db.query("select id from sportmap.player_invites where sender_id=$1 and recipient_id=$2",[a.actor.uuid,b.actor.uuid]);
 assert.equal(await rpc(b,"sportmap_save_discovery_profile",{target_city:state.manifest.catalog.city,discovery_mode:"hidden",target_time:"weekend",target_style:"beginner-friendly",sport_ids:["badminton"],area_note:"",nickname:"Người thử",introduction:"",sport_levels:{badminton:"intermediate"},target_cell:"v1:14333:4786"}),"saved");
 assert.equal(await rpc(b,"sportmap_answer_player_invite",{target_invite:invite.id,answer:"accepted"}),"unavailable");
 const [row]=await db.query("select status from sportmap.player_invites where id=$1",[invite.id]);
 assert.ok(!["pending","accepted"].includes(row.status));
 await db.query("update sportmap.player_discovery_grants set expires_at=now()-interval '1 second' where viewer_id=$1 and target_id=$2",[a.actor.uuid,c.actor.uuid]);
 assert.equal(await rpc(a,"sportmap_invite_player",{target_profile:expiryTarget,target_sport:"badminton"}),"unavailable");
}
