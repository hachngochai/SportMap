import Link from "next/link";
import { redirect } from "next/navigation";
import { createAuthClient } from "@/modules/auth/server";
import { signOut } from "@/modules/auth/actions";
import { adminVi as copy } from "@/i18n/admin-vi";
import { participationVi } from "@/i18n/participation-vi";
export default async function RestrictedPage() {
 const client=await createAuthClient();
 if(!client||(await client.auth.getUser()).data.user===null) redirect("/login");
 return <main className="mx-auto max-w-lg px-4 py-10"><h1 className="text-2xl font-bold">{copy.blockedTitle}</h1><p className="mt-4">{copy.blockedHelp}</p><div className="mt-5 flex flex-wrap gap-3"><form action={signOut}><button className="primary-button">{participationVi.auth.signOut}</button></form><Link href="/account/delete" className="filter-button">{copy.delete}</Link></div></main>;
}
