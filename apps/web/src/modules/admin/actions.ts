"use server";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { mutationClient } from "@/modules/auth/guard";

export async function adminChange(form: FormData) {
 const tab=["users","games","venues"].includes(String(form.get("tab")))?String(form.get("tab")):"overview";
 const params=new URLSearchParams({tab});
 for(const [key,max] of [["q",100],["filter",32],["sort",16],["page",4]] as const){const value=form.get(key);if(typeof value==="string"&&value.length<=max)params.set(key,value);}
 const path="/admin?"+params;
 const client=await mutationClient();
 if(!client) redirect(path+"&result=forbidden");
 const input=z.object({operation:z.enum(["suspend_user","restore_user","grant_moderator","revoke_moderator","cancel_game","hide_venue","restore_venue"]),target:z.string().min(1).max(80),reason:z.string().trim().min(10).max(300),confirm:z.literal("on"),country:z.string().regex(/^[A-Z]{2}$/),revision:z.string().regex(/^\d{1,9}$/).nullable()}).safeParse({operation:form.get("operation"),target:form.get("target"),reason:form.get("reason"),confirm:form.get("confirm"),country:form.get("country")??"VN",revision:form.get("revision")});
 if(!input.success) redirect(path+"&result=invalid");
 const v=input.data;
 const {data,error}=await client.rpc("sportmap_admin_change",{operation:v.operation,target:v.target,reason:v.reason,country:v.country,expected_revision:v.revision===null?null:Number(v.revision)});
 revalidatePath("/","layout");
 const result=!error&&["saved","forbidden","invalid","protected","unavailable","stale","conflict"].includes(data)?data:"error";
 redirect(path+"&result="+result);
}
