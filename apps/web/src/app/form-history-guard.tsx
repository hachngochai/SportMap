"use client";

import {useLayoutEffect} from "react";
import {hasUnsavedChanges} from "./unsaved-form";
import {productVi} from "@/i18n/product-vi";

type Entry={session:string;index:number};
const key="sportmapHistory";
function entry(state:unknown):Entry|null{
 if(!state||typeof state!=="object")return null;
 const value=(state as Record<string,unknown>)[key];
 if(!value||typeof value!=="object")return null;
 const candidate=value as Entry;
 return typeof candidate.session==="string"&&Number.isSafeInteger(candidate.index)?candidate:null;
}

// Index existing entries rather than inserting a sentinel/back-button trap. Only
// routing metadata is stored; form values and device coordinates never enter history.
export function FormHistoryGuard(){
 useLayoutEffect(()=>{
  const originalPush=history.pushState,originalReplace=history.replaceState;
  let current=entry(history.state)??{session:crypto.randomUUID(),index:0};
  let currentUrl=location.href,restoring=false;
  const tagged=(state:unknown,value:Entry)=>({...state&&typeof state==="object"?state:{},[key]:value});
  originalReplace.call(history,tagged(history.state,current),"");
  const push:History["pushState"]=function(this:History,state,unused,url){
   const next={session:current.session,index:current.index+1};
   originalPush.call(this,tagged(state,next),unused,url);current=next;currentUrl=location.href;
  };
  const replace:History["replaceState"]=function(this:History,state,unused,url){
   originalReplace.call(this,tagged(state,current),unused,url);currentUrl=location.href;
  };
  history.pushState=push;history.replaceState=replace;
  const pop=(event:PopStateEvent)=>{
   if(restoring){restoring=false;event.stopImmediatePropagation();return;}
   const target=entry(event.state),destination=new URL(location.href),source=new URL(currentUrl);
   const leaving=destination.pathname!==source.pathname||destination.search!==source.search;
   const dirty=[...document.querySelectorAll<HTMLFormElement>('form[data-guard-ready="true"]')].some(form=>form.getClientRects().length>0&&hasUnsavedChanges(form));
   if(leaving&&dirty&&target?.session===current.session&&target.index!==current.index&&!window.confirm(productVi.leaveForm)){
    event.stopImmediatePropagation();restoring=true;history.go(current.index-target.index);return;
   }
   if(target)current=target;
   else if(!leaving){current={session:current.session,index:current.index+1};originalReplace.call(history,tagged(history.state,current),"");}
   currentUrl=location.href;
  };
  const hash=()=>{
   if(location.href===currentUrl||restoring)return;
   current={session:current.session,index:current.index+1};
   originalReplace.call(history,tagged(history.state,current),"");currentUrl=location.href;
  };
  // Capture runs before the router's popstate handler: declining never unmounts
  // the editor, re-fetches it, or adds a second scroll-restoration owner.
  window.addEventListener("popstate",pop,true);
  window.addEventListener("hashchange",hash);
  return()=>{
   window.removeEventListener("popstate",pop,true);
   window.removeEventListener("hashchange",hash);
   if(history.pushState===push)history.pushState=originalPush;
   if(history.replaceState===replace)history.replaceState=originalReplace;
  };
 },[]);
 return null;
}
