"use client";
import {useActionState,useState} from "react";
import {unstable_rethrow} from "next/navigation";
import {proposeVenue,reviewVenueProposal} from "./venue-proposal-actions";
import {uxV4Vi as copy} from "@/i18n/ux-v4-vi";
import {UnsavedFormGuard} from "@/app/unsaved-form";
async function submit(previous:string|null,form:FormData){try{return await proposeVenue(previous,form);}catch(error){unstable_rethrow(error);return 'error';}}
async function review(previous:string|null,form:FormData){try{return await reviewVenueProposal(previous,form);}catch(error){unstable_rethrow(error);return 'error';}}
const field="min-h-11 rounded-lg border border-slate-300 bg-white p-2";
export function VenueProposalForm({requestId,venueId=""}:{requestId:string;venueId?:string}){
 const [kind,setKind]=useState(venueId?'correction':'new');const [state,action,pending]=useActionState(submit,null);
 return <form className="mt-5 grid gap-4" action={action} onReset={e=>e.preventDefault()}>{state!=='saved'&&<UnsavedFormGuard/>}<input type="hidden" name="request_id" value={requestId}/>
 <label className="field-label">{copy.proposalKind}<select className={field} name="proposal_kind" value={kind} onChange={e=>setKind(e.target.value)}>{Object.entries(copy.proposalKinds).map(([key,label])=><option key={key} value={key}>{label}</option>)}</select></label>
 <label className="field-label">{copy.venueId}<input className={field} name="target_venue" maxLength={80} defaultValue={venueId} required={kind!=='new'} readOnly={!!venueId}/></label>
 <label className="field-label">{copy.venueName}<input className={field} name="venue_name" required minLength={3} maxLength={160}/></label>
 <label className="field-label">{copy.venueAddress}<input className={field} name="venue_address" required minLength={5} maxLength={250}/></label>
 <label className="field-label">{copy.source}<input className={field} name="evidence_url" type="url" required maxLength={500} pattern="https://.*"/></label>
 <label className="field-label">{copy.evidence}<textarea className={field} name="proposal_note" required minLength={10} maxLength={500} rows={3}/></label>
 <button className="primary-button justify-self-start" disabled={pending||state==='saved'}>{pending?copy.pending:copy.submitProposal}</button>
 {state&&<p role={state==='saved'?'status':'alert'}>{state==='saved'?copy.proposalSent:state==='limited'?copy.proposalLimited:copy.proposalFailed}</p>}
 </form>;
}
export function ReviewVenueProposal({id,revision}:{id:string;revision:number}){
 const [state,action,pending]=useActionState(review,null);
 return <form action={action} onReset={e=>e.preventDefault()} className="mt-3 grid gap-3"><input name="proposal_id" type="hidden" value={id}/><input name="expected_revision" type="hidden" value={revision}/><label className="field-label">{copy.admin.decision}<select name="decision" className={field}>{Object.entries(copy.admin.decisions).map(([id,label])=><option key={id} value={id}>{label}</option>)}</select></label>
 <label className="field-label">{copy.admin.verified}<textarea className={field} rows={8} name="review" maxLength={6000} required defaultValue={'{\n  "note": "",\n  "name": "",\n  "address": "",\n  "city_id": "",\n  "lng": null,\n  "lat": null,\n  "sports": [],\n  "source_url": "",\n  "licence": "permission",\n  "public_access_confirmed": false\n}'}/></label>
 <label className="flex items-start gap-2 text-sm"><input name="confirm" type="checkbox" required/>{copy.admin.confirm}</label><button disabled={pending||state==='saved'} className="primary-button justify-self-start">{copy.admin.save}</button>{state&&<p role="status">{state==='saved'?copy.admin.saved:copy.admin.failed(state)}</p>}</form>;
}
