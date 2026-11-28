"use client";
import { useState } from "react";
import { productVi as copy } from "@/i18n/product-vi";
export function ShareGame({gameId,title,pilotSource = false}:{gameId:string;title:string;pilotSource?:boolean}) {
 const [message,setMessage]=useState(""),[fallback,setFallback]=useState("");
 const url=()=>new URL("/games/"+encodeURIComponent(gameId)+(pilotSource ? "?from=share" : ""),window.location.origin).href;
 async function copyLink() {
  const link=url();setFallback(link);
  try { await navigator.clipboard.writeText(link);setMessage(copy.copied); }
  catch { setMessage(copy.copyFailed); }
 }
 return <section className="mt-4 border-t border-slate-200 pt-4" aria-label={copy.share}>
  <div className="flex flex-wrap gap-2">
   <button className="filter-button" type="button" onClick={copyLink}>{copy.copyLink}</button>
   <button className="filter-button" type="button" onClick={async()=>{if(!navigator.share){await copyLink();return;}try{await navigator.share({title,url:url()});}catch(error){if(!(error instanceof Error&&error.name==="AbortError"))await copyLink();}}}>{copy.share}</button>
  </div>
  <p role="status" className="mt-2 text-sm">{message}</p>
  {fallback&&<input aria-label={copy.copyLink} readOnly value={fallback} onFocus={e=>e.currentTarget.select()} className="mt-2 w-full rounded-lg border p-2 text-sm"/>}
  <p className="mt-2 text-xs text-slate-600">{copy.pilotShare}</p>
 </section>;
}
