import {randomUUID} from "node:crypto";
import {redirect} from "next/navigation";
import {getSessionUser} from "@/modules/auth/server";
import {PageContainer,PageHeader} from "@/modules/ui/page";
import {VenueProposalForm} from "@/modules/map/venue-proposal-form";
import {uxV4Vi as copy} from "@/i18n/ux-v4-vi";
export default async function Propose({searchParams}:{searchParams:Promise<{venue?:string}>}){
 const params=await searchParams,venue=typeof params.venue==='string'&&/^[a-zA-Z0-9-]{1,80}$/.test(params.venue)?params.venue:'';
 if(!await getSessionUser())redirect('/login?next='+encodeURIComponent('/venues/propose'+(venue?'?venue='+venue:'')));
 return <PageContainer><PageHeader title={copy.proposalTitle} description={copy.proposalHelp}/><div className="max-w-xl"><VenueProposalForm requestId={randomUUID()} venueId={venue}/></div></PageContainer>;
}
