import Link from "next/link";
import {AdminRecordDrawer} from "./record-drawer";
import {AdminDashboard,type DashboardData} from "./dashboard";
import { redirect } from "next/navigation";
import { createAuthClient } from "@/modules/auth/server";
import { Suspense } from "react";
import { AdminPanelSkeleton } from "./panel-skeleton";
import {uxV4Vi} from "@/i18n/ux-v4-vi";
import { adminVi as copy } from "@/i18n/admin-vi";
import { adminChange } from "@/modules/admin/actions";
import { PendingButton } from "@/app/pending-button";
import { sessionLocationsEnabled } from "@/config/session-locations";
import { operationsVi } from "@/i18n/operations-vi";

type Row={id:string;email?:string;verified?:boolean;admin?:boolean;restricted?:boolean;countries?:string[];title?:string;status?:keyof typeof copy.states;revision?:number;starts_at?:string;venue?:string;name?:string;is_public?:boolean;operation?:keyof typeof copy.operations;target?:string;reason?:string;created_at?:string;actor?:string};
export default async function AdminPage({searchParams}:{searchParams:Promise<{tab?:string;q?:string;page?:string;result?:string;filter?:string;days?:string;sort?:string}>}) {
 const query=await searchParams;
 const tab=(query.tab&&Object.hasOwn(copy.tabs,query.tab)?query.tab:"overview") as keyof typeof copy.tabs;
 const page=Math.max(1,Math.min(1000,Number(query.page)||1));const q=(query.q??"").slice(0,100);
 const options=tab==='users'?['all','active','restricted','verified','unverified','admin','moderator']:tab==='games'?['all','open','closed','cancelled','future','upcoming_open']:tab==='venues'?['all','public','hidden']:['all'];
 const filter=options.includes(query.filter??'')?query.filter!:'all';
 const sorts=tab==='audit'?['default','oldest']:tab==='games'?['default','oldest','name']:['default','name'];
 const sort=sorts.includes(query.sort??'')?query.sort!:'default';
 const days=[7,30,90].includes(Number(query.days))?Number(query.days):30;
 return <Suspense key={JSON.stringify([tab,q,page,query.result,filter,days,sort])} fallback={<AdminPanelSkeleton />}>
  <AdminPanel tab={tab} q={q} page={Math.floor(page)} result={query.result} filter={filter} days={days} sort={sort} />
 </Suspense>;
}

async function AdminPanel({tab,q,page,result,filter,days,sort}:{tab:keyof typeof copy.tabs;q:string;page:number;result?:string;filter:string;days:number;sort:string}) {
 const client=await createAuthClient();
 if(!client) return null;
 const args={section:tab,query_text:q,page_number:page,filter_value:filter,sort_order:sort};
 const fetchPanel=()=>tab==="overview"?client.rpc("sportmap_admin_overview_v2",{days}):client.rpc("sportmap_admin_records_v2",args);
 let [response, operationsEnabled]=await Promise.all([fetchPanel(),tab==="overview"?sessionLocationsEnabled():false]);
 if(response.status===401) redirect("/login?next=%2Fadmin");
 // The data RPC checks live admin/restriction state on every request. Only a
 // first-time invite claim needs an extra round trip; never cache privileges.
 if(response.error?.code==="42501") {
   const claim=await client.rpc("sportmap_claim_admin_invitation");
   if(claim.status===401) redirect("/login?next=%2Fadmin");
   if(claim.error&&claim.error.code!=="42501") throw new Error("Unable to verify admin invitation");
   if(!claim.error) response=await fetchPanel();
   if(response.error?.code==="42501") return <section data-admin-denied><p>{copy.pending}</p><Link className="sm-action-link mt-4" href="/account">{copy.tabs.users}</Link></section>;
 }
 if(response.status===401) redirect("/login?next=%2Fadmin");
 if(response.error) throw new Error("Unable to load admin panel");
 const data=response.data;
 const panel=data as {has_more?:boolean;rows?:Row[];countries?:string[];users?:number;games?:number;reports?:number;restricted?:number};
 const rows=panel.rows??[];
 const link=(n:number)=>"/admin?"+new URLSearchParams({tab,q,filter,sort,page:String(n)});
 return <section data-admin-panel data-section={tab}>
  <Link prefetch={false} href="/admin/venues" className="filter-button mb-4">{uxV4Vi.proposalTitle}</Link>
  {operationsEnabled&&<Link prefetch={false} href="/admin/operations" className="filter-button mb-4 ml-2">{operationsVi.heading}</Link>}
  {result&&Object.hasOwn(copy.statuses,result)&&<p role="status" className="mb-4 rounded-lg border bg-white p-3">{copy.statuses[result as keyof typeof copy.statuses]}</p>}
  {tab==="overview"?<AdminDashboard data={data as DashboardData}/>:<>
   <form className="admin-filter-bar mb-5" action="/admin"><input type="hidden" name="tab" value={tab}/><label className="grid min-w-0 gap-1 text-sm">{copy.search}<input className="min-w-0 rounded-lg border p-3" name="q" maxLength={100} defaultValue={q}/></label>{tab!=="audit"&&<label className="grid gap-1 text-sm">{copy.filter}<select name="filter" defaultValue={filter} className="rounded-lg border p-3">{(tab==="users"?["all","active","restricted","verified","unverified","admin","moderator"]:tab==="games"?["all","open","closed","cancelled","future","upcoming_open"]:["all","public","hidden"]).map(key=><option key={key} value={key}>{copy.filters[key as keyof typeof copy.filters]}</option>)}</select></label>}<label className="grid gap-1 text-sm">{copy.sort}<select name="sort" defaultValue={sort} className="rounded-lg border p-3">{(tab==="audit"?["default","oldest"]:tab==="games"?["default","oldest","name"]:["default","name"]).map(key=><option key={key} value={key}>{copy.sorts[key as keyof typeof copy.sorts]}</option>)}</select></label><button className="filter-button self-end">{copy.find}</button></form>
   {tab==="users"&&<p className="mb-4 text-sm text-slate-600">{copy.accessHelp} {copy.protectedHelp}</p>}
   {!rows.length&&<p>{copy.empty}</p>}
   {!!rows.length&&<p className="mb-2 text-xs text-slate-500 sm:hidden">{copy.tableScroll}</p>}
   <div className="overflow-x-auto rounded-xl border bg-white"><table className="admin-table"><thead><tr><th>{copy.subject}</th><th>{copy.details}</th><th>{copy.action}</th></tr></thead><tbody>{rows.map(row=><tr key={row.id} data-admin-record><td>
    <h2 className="wrap-anywhere font-bold">{row.email??row.title??row.name??(row.operation?copy.operations[row.operation]??row.operation:row.id)}</h2>
    <p className="mt-1 wrap-anywhere text-xs text-slate-500">{row.id}</p>
    </td><td>{row.email&&<p className="mt-2">{row.verified?copy.verified:copy.unverified} · {row.admin?copy.administrator:row.restricted?copy.restricted:copy.active}{row.countries?.length?" · "+copy.moderator+": "+row.countries.join(", "):""}</p>}
    {row.status&&<p className="mt-2">{copy.states[row.status]} · {row.venue} · {new Date(row.starts_at!).toLocaleString("vi-VN",{timeZone:"Asia/Ho_Chi_Minh"})}</p>}
    {typeof row.is_public==="boolean"&&<p>{row.is_public?copy.public:copy.hidden}</p>}
    </td><td>{tab==="audit"?<><p className="mt-2 wrap-anywhere">{row.reason}</p><p className="mt-2 wrap-anywhere text-sm text-slate-500">{row.actor} · {row.target} · {new Date(row.created_at!).toLocaleString("vi-VN",{timeZone:"Asia/Ho_Chi_Minh"})}</p></>:!row.admin&&<AdminRecordDrawer title={row.email??row.title??row.name??row.id}>
     <form action={adminChange} className="mt-3 grid min-w-0 gap-3">
      <input type="hidden" name="q" value={q}/><input type="hidden" name="filter" value={filter}/><input type="hidden" name="sort" value={sort}/><input type="hidden" name="page" value={page}/><input type="hidden" name="tab" value={tab}/><input type="hidden" name="target" value={row.id}/>{row.revision!==undefined&&<input type="hidden" name="revision" value={row.revision}/>}
      <label className="grid gap-1 text-sm">{copy.action}<select name="operation" className="min-w-0 rounded-lg border p-3">{(tab==="users"?[row.restricted?"restore_user":"suspend_user","grant_moderator","revoke_moderator"]:tab==="games"?["cancel_game"]:[row.is_public?"hide_venue":"restore_venue"]).map(op=><option key={op} value={op}>{copy.operations[op as keyof typeof copy.operations]}</option>)}</select></label>
      {tab==="users"&&<label className="grid gap-1 text-sm">{copy.country}<select name="country" className="rounded-lg border p-3">{panel.countries?.map(c=><option key={c}>{c}</option>)}</select></label>}
      <label className="grid gap-1 text-sm">{copy.reason}<textarea name="reason" minLength={10} maxLength={300} required rows={2} className="min-w-0 rounded-lg border p-3"/></label>
      <label className="flex items-start gap-2 text-sm"><input type="checkbox" name="confirm" required className="mt-1"/>{copy.confirm}</label>
      <PendingButton className="primary-button justify-self-start">{copy.submit}</PendingButton>
     </form></AdminRecordDrawer>}
   </td></tr>)}</tbody></table></div>
   <div className="mt-5 flex flex-wrap items-center gap-3">{page>1&&<Link className="filter-button" href={link(page-1)}>{copy.previous}</Link>}<span>{copy.page} {page}</span>{panel.has_more&&page<1000&&<Link className="filter-button" href={link(page+1)}>{copy.next}</Link>}</div>
  </>}
 </section>;
}
