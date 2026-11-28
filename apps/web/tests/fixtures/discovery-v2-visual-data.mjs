import {writeFile} from 'node:fs/promises';
export async function pinV2VisualData(engine){
 // Only the isolated HTTP fixture calls this, before starting its database
 // socket. Stable next-day times make before/after visual data identical.
 await engine.exec(`with times as(select id,row_number() over(order by id) n from sportmap.games)
 update sportmap.games g set starts_at=((date_trunc('day',now() at time zone 'Asia/Ho_Chi_Minh')+interval '1 day 11 hours'+times.n*interval '1 hour') at time zone 'Asia/Ho_Chi_Minh') from times where g.id=times.id`);
}
export async function writeV2VisualData(db,directory){
 const {rows}=await db.query("select id,sport_id,title_vi,starts_at,level,game_choices,sport_domain,venue_id,fee_minor,open_slots,status from sportmap.games where id not in ('v2-single','v2-double','v2-legacy','v2-running') order by id");
 await writeFile(directory+'fixture.json',JSON.stringify(rows,null,2));
}
