"use server";
import {z} from "zod";
import {revalidatePath} from "next/cache";
import {redirect,unstable_rethrow} from "next/navigation";
import {mutationClient} from "@/modules/auth/guard";
const text=(min:number,max:number)=>z.string().trim().min(min).max(max);
const source=z.url().max(500).refine(value=>{const url=new URL(value);return url.protocol==="https:"&&!url.username&&!url.password;});
export async function proposeVenue(_state:string|null,form:FormData){
 const input=z.object({request_id:z.uuid(),proposal_kind:z.enum(["new","correction","closed"]),target_venue:text(0,80).nullable(),venue_name:text(3,160),venue_address:text(5,250),evidence_url:source,proposal_note:text(10,500)}).safeParse(Object.fromEntries(['request_id','proposal_kind','target_venue','venue_name','venue_address','evidence_url','proposal_note'].map(k=>[k,form.get(k)])));
 if(!input.success)return "invalid";
 try{const client=await mutationClient();if(!client)return "forbidden";const result=await client.rpc('sportmap_propose_venue',{...input.data,target_venue:input.data.target_venue||null});return !result.error&&['saved','limited','invalid','forbidden'].includes(result.data)?result.data as string:'error';}catch(error){unstable_rethrow(error);return 'error';}
}
export async function reviewVenueProposal(_state:string|null,form:FormData){
 const input=z.object({proposal_id:z.uuid(),expected_revision:z.coerce.number().int().min(0),decision:z.enum(['reject','publish','merge','closed']),confirm:z.literal('on')}).safeParse(Object.fromEntries(form));if(!input.success)return 'invalid';
 let review:unknown;try{const raw=String(form.get('review'));if(raw.length>6000)return 'invalid';review=JSON.parse(raw);}catch{return 'invalid';}
 try{const client=await mutationClient();if(!client)return 'forbidden';const result=await client.rpc('sportmap_review_venue_proposal',{proposal_id:input.data.proposal_id,expected_revision:input.data.expected_revision,decision:input.data.decision,review});if(!result.error&&result.data==='saved'){revalidatePath('/','layout');redirect('/admin/venues?review=saved');}return !result.error&&typeof result.data==='string'?result.data:'error';}catch(error){unstable_rethrow(error);return 'error';}
}
