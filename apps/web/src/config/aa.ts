import "server-only";
import {cache} from "react";
import {createAuthClient} from "@/modules/auth/server";
import {readCountryConfig} from "./country-flags";

// Both application rollout and complete DB capability are required. No half rollout.
export const aaEnabled=cache(async()=>{
  if(process.env.SPORTMAP_AA_ENABLED!=="true")return false;
  let data: { version?: unknown; ready?: unknown; domainVersion?: unknown; timeVersion?: unknown } | null = null;
  if (process.env.DISCOVERY_SOURCE === "database") {
    try { data = (await readCountryConfig()).aaCapability; }
    catch { throw new Error("AA capability is not ready."); }
  } else {
    const client=await createAuthClient();
    const result=client?await client.rpc("sportmap_aa_capability"): {data:null,error:true};
    if (result.error) throw new Error("AA capability is not ready.");
    data = result.data;
  }
  if(data?.version!==1||data?.ready!==true||data?.domainVersion!==1||data?.timeVersion!==1)throw new Error("AA capability is not ready.");
  return true;
});
