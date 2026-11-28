import { Suspense, type ReactNode } from "react";
import { notFound } from "next/navigation";
import { requireUser } from "@/modules/auth/guard";
import { adminVi } from "@/i18n/admin-vi";
import { AdminShell } from "../admin/admin-shell";
import "../admin/admin-v2.css";

export default async function ModerationLayout({children}:{children:ReactNode}) {
  const {client,user}=await requireUser("/moderation");
  const [moderator,admin]=await Promise.all([
    client.rpc("sportmap_is_moderator"),
    client.rpc("sportmap_is_admin"),
  ]);
  if(moderator.error||admin.error) throw new Error("Unable to verify moderation access");
  if(moderator.data!==true) notFound();
  return <Suspense fallback={null}><AdminShell email={user.email??adminVi.moderator} canModerate canAdmin={admin.data===true} showHeading={false}>{children}</AdminShell></Suspense>;
}
