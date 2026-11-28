import {load,database,saveManifest} from "./lib.mjs";
export async function seedHostedProfiles(){
const state=await load(),{config,manifest}=state;
if(config.target!=="hosted")throw new Error("Hosted fixture helper only.");
const profiles=manifest.actors.map(a=>({user_id:a.uuid,city_id:manifest.catalog.city,
 visible:a.mode!=="stealth"&&a.cohort!=="core",display_name:a.nickname,play_cell:a.cell,disclose_profile:a.mode==="profile"}));
const db=database(config);
try{
 await db.query(`insert into sportmap.player_profiles(user_id,city_id,visible,play_time,play_style,display_name,bio,play_cell,disclose_profile,is_demo)
 select x.user_id,x.city_id,x.visible,'weekend','social',x.display_name,'Hồ sơ QA dùng trong lượt thử.',x.play_cell,x.disclose_profile,true
 from jsonb_to_recordset($1::jsonb) as x(user_id uuid,city_id text,visible boolean,display_name text,play_cell text,disclose_profile boolean)
 on conflict(user_id) do nothing`,[JSON.stringify(profiles)]);
 await db.query(`insert into sportmap.player_sports(user_id,sport_id,skill_level)
 select x.user_id,'badminton','intermediate' from jsonb_to_recordset($1::jsonb) as x(user_id uuid)
 on conflict do nothing`,[JSON.stringify(profiles)]);
 const rows=await db.query("select count(*)::int as count from sportmap.player_profiles where user_id=any($1::uuid[])",[profiles.map(p=>p.user_id)],{readOnly:true});
 if(rows[0].count!==100)throw new Error("Hosted profile count mismatch.");
 manifest.hostedProfilesSeeded=true;await saveManifest(state);
 console.log("100 owned synthetic hosted profiles ready; no city flags or moderator grants changed.");
}finally{await db.close();}

}
