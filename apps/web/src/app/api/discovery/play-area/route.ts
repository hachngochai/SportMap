import {sql} from "drizzle-orm";
import {getDatabase} from "@/db/client";
import {readBoundedJson} from "@/modules/map/request-json";
import {playCellBounds} from "@/modules/players/play-area";
import {discoveryCountryCode} from "@/modules/map/country-config";
const headers={"Cache-Control":"no-store"};
// Resolves only an explicitly selected coarse play cell, never device GPS.
// These are the existing profile catalog's supported areas, not new province boundaries.
export async function POST(request:Request){
 if(request.headers.get("content-type")?.split(";")[0].trim().toLowerCase()!=="application/json")return Response.json({error:"unsupported_media_type"},{status:415,headers});
 const cell=await readBoundedJson(request,128);if(typeof cell!=="string"||!playCellBounds(cell))return Response.json({error:"invalid_area"},{status:400,headers});
 try{const cities=await getDatabase().execute(sql`with matches as(select c.id,c.name_vi as label,c.search_region_id from sportmap.cities c left join sportmap.search_regions r on r.id=c.search_region_id
 where c.country_code=${discoveryCountryCode()} and case when r.id is not null then extensions.st_covers(r.geometry,extensions.st_centroid(sportmap.play_cell_bounds(${cell}))) else extensions.st_intersects(c.bounds,sportmap.play_cell_bounds(${cell})) end)
 select id,label from matches where search_region_id is not null or not exists(select from matches where search_region_id is not null) order by id limit 8`);return Response.json({cities},{headers});}catch{console.error("Play area resolution failed");return Response.json({error:"unavailable"},{status:503,headers});}
}
