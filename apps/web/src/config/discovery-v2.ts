import "server-only";
import {cache} from "react";
import {createAuthClient} from "@/modules/auth/server";
import {readCountryConfig} from "./country-flags";

export const discoveryV2Enabled=cache(async()=>{
 if(process.env.SPORTMAP_DISCOVERY_V2_ENABLED!=="true")return false;
 let data: { version?: unknown; ready?: unknown } | null = null;
 if (process.env.DISCOVERY_SOURCE === "database") {
  try { data = (await readCountryConfig()).searchCapability; }
  catch { throw new Error("Discovery V2 capability is not ready."); }
 } else {
  const client=await createAuthClient(),result=client?await client.rpc("sportmap_search_capability"):null;
  if(result?.error)throw new Error("Discovery V2 capability is not ready.");
  data = result?.data ?? null;
 }
 if(data?.version!==2||data?.ready!==true)throw new Error("Discovery V2 capability is not ready.");
 return true;
});
