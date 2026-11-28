"use client";
import Link,{useLinkStatus} from "next/link";
import {usePathname,useRouter} from "next/navigation";
import {useEffect,useState,type ComponentProps} from "react";
import {uxV4Vi} from "@/i18n/ux-v4-vi";
// Per-tab budget, no account/result data. No viewport sweep over every card.
let windowStart=0,uses=0;
function PendingLabel(){const {pending}=useLinkStatus();return pending?<span className="link-pending" data-nav-pending="true" role="status">{uxV4Vi.opening}</span>:null;}
export function IntentLink({children,onPointerEnter,onFocus,onPointerDown,onNavigate,warm=true,feedback=false,...props}:Omit<ComponentProps<typeof Link>,"prefetch">&{warm?:boolean;feedback?:boolean}){
 const router=useRouter(),[requested,setRequested]=useState(false);
 const pathname=usePathname();useEffect(()=>setRequested(false),[pathname]);
 const prepare=()=>{
  const connection=(navigator as Navigator&{connection?:{saveData?:boolean;effectiveType?:string}}).connection;
  if(!warm||connection?.saveData||connection?.effectiveType?.includes('2g'))return;
  const now=Date.now();if(now-windowStart>10000){windowStart=now;uses=0;}if(uses>=2)return;uses++;
  if(typeof props.href==="string"&&props.href.startsWith('/')&&!props.href.startsWith('//'))router.prefetch(props.href);
 };
 return <Link {...props} prefetch={false} data-nav-pending={requested?"true":undefined} aria-busy={requested||undefined}
 onPointerEnter={e=>{if(e.pointerType!=="touch")prepare();onPointerEnter?.(e);}} onFocus={e=>{prepare();onFocus?.(e);}} onPointerDown={e=>{if(e.pointerType==="touch")prepare();onPointerDown?.(e);}}
 onNavigate={e=>{onNavigate?.(e);if(feedback)setRequested(true);}}>{children}{feedback&&<PendingLabel/>}</Link>;
}
