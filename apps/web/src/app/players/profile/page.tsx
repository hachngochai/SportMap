import {redirect} from "next/navigation";
export default async function LegacyProfile({searchParams}:{searchParams:Promise<Record<string,string|string[]|undefined>>}){
  const params=await searchParams,query=new URLSearchParams();
  for(const key of ["from","returnTo","section","error"]){const value=params[key];if(typeof value==="string")query.set(key,value);}
  redirect("/account/edit"+(query.size?"?"+query.toString():""));
}
