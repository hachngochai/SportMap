import {sessionLocationVi} from "@/i18n/session-location-vi";
import {coverageVi} from "@/i18n/coverage-vi";
import {sessionLocationsEnabled} from "@/config/session-locations";
import {uxV4Vi as copy} from "@/i18n/ux-v4-vi";
import {redirect} from "next/navigation";
import Link from "next/link";
import {getSessionUser,createAuthClient} from "@/modules/auth/server";
import {PageContainer,PageHeader} from "@/modules/ui/page";
import {ReviewVenueProposal} from "@/modules/map/venue-proposal-form";
export default async function VenueQueue({searchParams}:{searchParams:Promise<{after?:string;review?:string}>}){
 if(!await getSessionUser())redirect('/login?next=%2Fadmin');const client=await createAuthClient();if(!client||(await client.rpc('sportmap_is_admin')).data!==true)redirect('/admin');
 const params=await searchParams,after=params.after&&/^[a-f0-9-]{36}$/.test(params.after)?params.after:null;
 const [result,coverageEnabled]=await Promise.all([client.rpc('sportmap_venue_proposal_queue',{before_id:after}),sessionLocationsEnabled()]);if(result.error)throw new Error('Venue proposal queue unavailable');
 const rows=(result.data??[]) as {id:string;kind:keyof typeof copy.proposalKinds;name:string;address:string;source_url:string|null;note:string;venue_id:string|null;revision:number;city_id?:string|null;point?:{lng:number;lat:number}|null}[];
 return <PageContainer><PageHeader title={copy.admin.title} description={copy.admin.help}/>
 {coverageEnabled&&<Link prefetch={false} className="filter-button mt-4" href="/catalog-coverage">{coverageVi.title}</Link>}
 {params.review==='saved'&&<p role="status" className="mt-4 font-semibold text-emerald-800">{copy.admin.saved}</p>}
 {!rows.length&&<p className="mt-5">{copy.admin.empty}</p>}{rows.map(row=><article className="list-card mt-4" key={row.id} data-proposal-id={row.id}><h2 className="font-bold">{row.name} · {copy.proposalKinds[row.kind]}</h2><p>{row.address}</p><p>{row.venue_id}</p><p className="whitespace-pre-wrap">{row.note}</p>{row.source_url?<a href={row.source_url} target="_blank" rel="noopener noreferrer" className="underline">{copy.admin.source}</a>:<p className="text-sm">{sessionLocationVi.queueSource}</p>}{row.point&&<p className="text-sm">{row.city_id} · {row.point.lng}, {row.point.lat}</p>}<ReviewVenueProposal id={row.id} revision={row.revision}/></article>)}{rows.length===30&&<Link className="filter-button mt-4" href={'/admin/venues?after='+rows.at(-1)!.id}>{copy.admin.next}</Link>}</PageContainer>;
}
