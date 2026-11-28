import { Suspense, type ReactNode } from "react";
import { requireUser } from "@/modules/auth/guard";
import { adminVi as copy } from "@/i18n/admin-vi";
import {AdminShell} from "./admin-shell";
import "./admin-v2.css";
import {v6Capabilities} from "@/config/v6";

export default async function AdminLayout({ children }: { children: ReactNode }) {
  const {client,user}=await requireUser("/admin");
  let [allowed,moderation]=await Promise.all([client.rpc('sportmap_is_admin'),client.rpc('sportmap_is_moderator')]);
  if(allowed.error)throw new Error('Unable to verify admin access');
  if(allowed.data!==true){allowed=await client.rpc('sportmap_claim_admin_invitation');if(allowed.data===true)moderation=await client.rpc('sportmap_is_moderator');}
  if(allowed.error)throw new Error('Unable to verify admin access');
  if(allowed.data!==true)return <main data-admin-denied className="mx-auto max-w-lg px-4 py-10"><h1>{copy.title}</h1><p>{copy.pending}</p></main>;
  return <Suspense fallback={null}><AdminShell email={user.email??copy.administrator} canModerate={!moderation.error&&moderation.data===true}
    canFeedback={(await v6Capabilities()).feedback}>{children}</AdminShell></Suspense>;
}
