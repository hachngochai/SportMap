"use client";

import {useEffect,useState} from "react";
import type {DiscoveryResponse} from "@/modules/map/discovery-contract";
import {requestDiscoveryPage} from "@/modules/map/use-discovery-results";

type CheckedPage = {scope:string; from:string; catalog:string; ids:string[]};

export function useRecommendationUpdates(
  scope:string|null, shown:DiscoveryResponse|undefined, catalog:string|null, connected:boolean,
) {
  const from=shown?.catalogRevision;
  const [checked,setChecked]=useState<CheckedPage>();

  useEffect(()=>{
    if (!connected || !scope || !from || !catalog || from===catalog) return;
    let pending:AbortController|undefined;
    const check=async()=>{
      pending?.abort();
      if (document.hidden || !navigator.onLine) return;
      const controller=new AbortController();
      pending=controller;
      const result=await requestDiscoveryPage<DiscoveryResponse>("recommendations",{revision:scope},controller.signal,5000);
      if (controller.signal.aborted || "error" in result || !result.response.catalogRevision) return;
      setChecked({scope,from,catalog:result.response.catalogRevision,ids:result.response.results.map(({game})=>game.id)});
    };
    // Coalesce catalog writes and keep the displayed results in place while
    // the normal recommendation query checks eligibility and rank.
    const timer=setTimeout(()=>void check(),250);
    document.addEventListener("visibilitychange",check);
    window.addEventListener("online",check);
    return ()=>{
      clearTimeout(timer);
      pending?.abort();
      document.removeEventListener("visibilitychange",check);
      window.removeEventListener("online",check);
    };
  },[scope,from,catalog,connected]);

  if (!shown || !catalog || from===catalog || checked?.scope!==scope ||
      checked?.from!==from || checked?.catalog!==catalog) return 0;
  const displayed=new Set(shown.results.map(({game})=>game.id));
  return checked.ids.filter(id=>!displayed.has(id)).length;
}
