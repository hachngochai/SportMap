"use client";
import {startTransition,useActionState,useEffect,useRef,useState,type ReactNode} from "react";
import {unstable_rethrow} from "next/navigation";
import {uxV3Vi as v3} from "@/i18n/ux-v3-vi";
import {saveProfileDraft,type ProfileSaveState} from "./actions";
import {hasUnsavedChanges,UnsavedFormGuard} from "@/app/unsaved-form";
import {PendingButton} from "@/app/pending-button";
import {playersVi} from "@/i18n/players-vi";
import {profileVi as copy} from "@/i18n/profile-vi";
import {ProfileErrors,profileErrorLabel,profileFieldId} from "./profile-field";

function revealField(field:string,focus=false){
  const target=document.getElementById(profileFieldId(field));
  for(let parent=target?.parentElement;parent;parent=parent.parentElement){if(parent instanceof HTMLDetailsElement)parent.open=true;}
  if(focus){
    const control=target?.querySelector<HTMLElement>('input:not([type="hidden"]):not(:disabled),select:not(:disabled),textarea:not(:disabled),button:not(:disabled)')??target;
    control?.focus({preventScroll:true});control?.scrollIntoView({block:"center",behavior:"instant"});
  }
}
async function submitProfile(previous:ProfileSaveState|null,form:FormData):Promise<ProfileSaveState|null>{
  try{return await saveProfileDraft(previous,form);}
  catch(error){
    unstable_rethrow(error);
    // A failed browser -> Server Action request never reaches the server's
    // RPC error handling. Keep the mounted form and its draft here too.
    return {fields:[],code:error instanceof Error&&"digest" in error?"system":"network"};
  }
}
export function ProfileEditForm({children,returnTo}:{children:ReactNode;returnTo:string}){
  // Hydrated submissions keep the mounted draft on transport failures.
  const [progressiveState,progressiveAction,progressivePending]=useActionState(saveProfileDraft,null);
  const [clientState,action,clientPending]=useActionState(submitProfile,null);
  const state=clientState??progressiveState,pending=clientPending||progressivePending;
  const summary=useRef<HTMLDivElement>(null);
  const formRef=useRef<HTMLFormElement>(null);
  const [local,setLocal]=useState<ProfileSaveState|null>(null),[dirty,setDirty]=useState(false);
  const error=local??state;
  useEffect(() => {
    const form = formRef.current;
    if (!form || pending) return;
    let frame = 0;
    const sync = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => setDirty(hasUnsavedChanges(form)));
    };
    const changes = new MutationObserver(sync);
    changes.observe(form,{subtree:true,childList:true,attributes:true,attributeFilter:["value","checked"]});
    form.addEventListener("input",sync);
    form.addEventListener("change",sync);
    sync();
    return () => {
      cancelAnimationFrame(frame);
      changes.disconnect();
      form.removeEventListener("input",sync);
      form.removeEventListener("change",sync);
    };
  }, [pending]);
  useEffect(()=>{if(error){for(const field of error.fields)revealField(field);summary.current?.focus();}},[error]);
  return <ProfileErrors value={error?.fields??[]}><form ref={formRef} id="player-profile-form" action={progressiveAction} noValidate onChange={()=>setLocal(null)} onInvalidCapture={event=>{
      const control=event.target as HTMLElement;for(let parent=control.parentElement;parent;parent=parent.parentElement)if(parent instanceof HTMLDetailsElement)parent.open=true;
    }} onSubmit={event=>{
      if(pending||!hasUnsavedChanges(event.currentTarget)){event.preventDefault();return;}
      const form=event.currentTarget,data=new FormData(form),fields:string[]=[];
      if(!form.checkValidity())for(const control of form.querySelectorAll<HTMLElement>(":invalid")){const group=control.closest('[id^="profile-field-"]');if(group)fields.push(group.id.replace("profile-field-","").replace(/^(sport_domains|sport_levels|sport_preferences)-/,"$1."));}
      if(!data.getAll("sports").length||data.getAll("sports").length>5)fields.push("sport_ids");
      if(data.get("discovery_mode")!=="hidden"&&!data.get("play_cell"))fields.push("target_cell");
      if(form.querySelector('[data-area-pending="true"],[data-area-error="true"]'))fields.push("target_cell");
      if(fields.length){event.preventDefault();const unique=[...new Set(fields)];setLocal({fields:unique,code:"validation"});for(const field of unique)revealField(field);revealField(unique[0],true);return;}
      setLocal(null);
      event.preventDefault();startTransition(()=>action(data));
    }} onReset={event=>event.preventDefault()} className="mt-5 grid gap-6" aria-busy={pending}>
    <UnsavedFormGuard/>
    <input type="hidden" name="returnTo" value={returnTo}/>
    {error&&<div ref={summary} role="alert" tabIndex={-1} className="rounded-xl border border-red-300 p-3"><p>{v3.profileErrors[error.code??"validation"]}</p><ul>{error.fields.map(field=><li key={field}><a href={`#${profileFieldId(field)}`} onClick={event=>{event.preventDefault();revealField(field,true);}} className="underline">{profileErrorLabel(field)}</a></li>)}</ul></div>}
    <fieldset disabled={pending} className="contents">{children}</fieldset>
    <div className="profile-save-bar"><p role="status" className="text-sm">{pending?v3.saving:error?v3.profileErrors[error.code??"validation"]:dirty?v3.dirty:v3.idle}</p><PendingButton type="submit" className="sm-btn-primary" disabled={!dirty||pending}>{playersVi.save}</PendingButton></div>
  </form></ProfileErrors>;
}
