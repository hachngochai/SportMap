import {getDatabase} from "@/db/client";
import {readBoundedJson} from "@/modules/map/request-json";
import { regionCatalogQuery } from "@/modules/map/suggestion-query";
import {validSearchText} from "@/modules/map/places";
import {discoveryCountryCode} from "@/modules/map/country-config";
const headers={"Cache-Control":"no-store"};
export async function POST(request:Request){
 if(request.headers.get("content-type")?.split(";")[0].trim().toLowerCase()!=="application/json")return Response.json({error:"unsupported_media_type"},{status:415,headers});
 const value=await readBoundedJson(request,1024);
 if(typeof value!=="string"||value.trim().length<2||!validSearchText(value))return Response.json({error:"invalid_search"},{status:400,headers});
 try{
 const db=getDatabase(),country=discoveryCountryCode();
 const [row]=await db.execute<{regions:unknown[];count:number}>(regionCatalogQuery(country,value,12));
 if(!Number(row?.count))return Response.json({error:"catalog_unavailable"},{status:503,headers});
 return Response.json({regions:row.regions,coverage:{count:row.count,geometry:"reference-polygons",profileRule:"cell-center-covered"}},{headers});
 }catch{console.error("Region catalog unavailable");return Response.json({error:"catalog_unavailable"},{status:503,headers});}
}
