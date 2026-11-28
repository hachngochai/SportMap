import {saveManifest} from "./lib.mjs";
export async function seedFullGames(state,db){
 const full=state.manifest.games.filter(g=>g.kind==="catalog"&&g.initialSlots===0&&g.status==="open");
 for(let index=0;index<full.length;index++){
  const game=full[index];
  if(!game.id.startsWith(state.manifest.runId+"-game-"))throw new Error("Fixture owner mismatch.");
  for(const actor of state.manifest.actors.slice(20+index*4,24+index*4)){
   await db.query("insert into sportmap.participations(game_id,player_id,status) values($1,$2,'confirmed') on conflict do nothing",[game.id,actor.uuid]);
  }
  game.initialSlots=4;
 }
 if(full.length)await saveManifest(state);
}
