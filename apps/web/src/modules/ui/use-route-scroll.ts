"use client";
import {useEffect,useRef} from "react";

export function useRouteScroll(target:{y:number;key:number}|null,ready:boolean){
  const finished=useRef<typeof target>(null);
  useEffect(()=>{
    if(!target||finished.current===target)return;
    let frame=0;
    const stop=()=>{finished.current=target;cancelAnimationFrame(frame);};
    if(ready)frame=requestAnimationFrame(()=>{
      // The route marks ready only after replacing its skeleton/results. Clamp when
      // an expired snapshot returns fewer cards, rather than waiting for an impossible height.
      const max=Math.max(0,document.documentElement.scrollHeight-innerHeight);
      window.scrollTo(0,Math.min(target.y,max));stop();
    });
    const events=["pointerdown","touchstart","wheel","keydown"] as const;
    events.forEach(name=>window.addEventListener(name,stop,{once:true,passive:true}));
    return()=>{cancelAnimationFrame(frame);events.forEach(name=>window.removeEventListener(name,stop));};
  },[target,ready]);
}
