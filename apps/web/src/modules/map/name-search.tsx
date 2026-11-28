"use client";
import {useEffect,useId,useState} from "react";
import {SearchBar} from "@/modules/ui/search-bar";
import {uxV3Vi as copy} from "@/i18n/ux-v3-vi";
import {uxV4Vi} from "@/i18n/ux-v4-vi";
import {validSearchText} from "./places";
export function NameSearch({value,onApply,label}:{value:string;onApply:(query:string)=>void;label:string}){
 const id=useId(),[draft,setDraft]=useState(value),[ready,setReady]=useState(false);useEffect(()=>setReady(true),[]);useEffect(()=>setDraft(value),[value]);
 const term=draft.trim().replace(/\s+/g," "),valid=validSearchText(term);
 const apply=()=>{if(valid)onApply(term);};
 return <div className="name-search" aria-busy={!ready}>
  <SearchBar id={id} label={label} input={{value:draft,readOnly:!ready,maxLength:100,"aria-invalid":!valid||undefined,
    "aria-errormessage":!valid?id+"-error":undefined,onChange:e=>setDraft(e.target.value),
    onKeyDown:e=>{if(e.key==="Enter"&&!e.nativeEvent.isComposing){e.preventDefault();apply();}}}}
    submit={{label:copy.search,disabled:!ready||!valid,onClick:apply}}/>
  {!valid&&<p id={id+"-error"} role="alert">{uxV4Vi.invalidSearch}</p>}
  {(value||draft)&&<button type="button" className="sm-action-link" onClick={()=>{setDraft("");onApply("");}}>{copy.clearName}</button>}
 </div>;
}
