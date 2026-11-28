"use client";
import {useEffect,useId,useRef,useState} from "react";
import {SearchBar} from "@/modules/ui/search-bar";
import {uxV3Vi as copy} from "@/i18n/ux-v3-vi";
import {normalizePlaceName,validSearchText} from "./places";
import {requestDeadline} from "../ui/request-deadline";
import {uxV4Vi} from "@/i18n/ux-v4-vi";
import type {SearchRegion} from "./search-region";
const cache=new Map<string,{at:number;regions:SearchRegion[]}>();
export function RegionPicker({onSelect,label=copy.region}:{onSelect:(region:SearchRegion)=>void;label?:string}){
 const id=useId(),[query,setQuery]=useState(""),[status,setStatus]=useState<"idle"|"pending"|"done"|"error">("idle"),[matches,setMatches]=useState<SearchRegion[]>([]),active=useRef<AbortController|null>(null);
 const [ready,setReady]=useState(false);useEffect(()=>{setReady(true);return()=>active.current?.abort();},[]);
 const change=(text:string)=>{active.current?.abort();setQuery(text);setStatus("idle");setMatches([]);};
 const term=query.trim(),valid=validSearchText(term);
 async function search(){
  if(!valid||term.length<2||status==="pending")return;
  active.current?.abort();const request=new AbortController();active.current=request;
  const key=normalizePlaceName(term),cached=cache.get(key);if(cached&&Date.now()-cached.at<300000){setMatches(cached.regions);setStatus("done");return;}
  setStatus("pending");
  const deadline=requestDeadline(request.signal,12_000);
  try {
    const response=await fetch("/api/discovery/regions",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(term),signal:deadline.signal});
    if(!response.ok)throw new Error();
    const data=await response.json();
    if(request.signal.aborted)return;
    setMatches(data.regions);setStatus("done");cache.delete(key);cache.set(key,{at:Date.now(),regions:data.regions});
    if(cache.size>30)cache.delete(cache.keys().next().value!);
  }catch{if(!request.signal.aborted)setStatus("error");}
  finally{deadline.dispose();}
 }
 return <div className="region-picker">
  <SearchBar id={id} label={label} input={{value:query,readOnly:!ready,maxLength:100,onChange:e=>change(e.target.value),
    onKeyDown:e=>{if(e.key==="Enter"&&!e.nativeEvent.isComposing){e.preventDefault();void search();}},
    "aria-describedby":id+"-help","aria-invalid":!valid||undefined,"aria-errormessage":!valid?id+"-error":undefined}}
    submit={{label:copy.regionSubmit,disabled:!ready||!valid||term.length<2||status==="pending",onClick:()=>void search()}}/>
  <p id={id+"-help"} className="mt-1 text-xs text-slate-600">{copy.regionShortHelp}</p>
  {!valid&&<p id={id+"-error"} role="alert">{uxV4Vi.invalidSearch}</p>}
  {status==="pending"&&<p role="status">{copy.updating}</p>}{status==="error"&&<p role="alert">{copy.regionUnavailable}</p>}
  {status==="done"&&(matches.length?<ul className="divide-y divide-slate-200 rounded-lg border border-slate-200">{matches.map(region=><li key={region.id}><button type="button" className="min-h-11 w-full p-3 text-left text-sm" onClick={()=>{onSelect(region);change("");}}>{region.label}{region.parentLabel&&` · ${region.parentLabel}`}{region.kind==="familiar"&&` · ${copy.familiarRegion}`}</button></li>)}</ul>:<p role="status" className="text-sm">{copy.regionEmpty}</p>)}
 </div>;
}
