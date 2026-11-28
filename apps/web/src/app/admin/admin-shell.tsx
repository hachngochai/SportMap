"use client";
import {useEffect,useRef,useState,type ReactNode} from "react";
import {Menu,Search,ShieldCheck,X,ExternalLink,UserRound,LogOut} from "lucide-react";
import Link from "next/link";
import {signOut} from "@/modules/auth/actions";
import {participationVi} from "@/i18n/participation-vi";
import {usePathname,useSearchParams} from "next/navigation";
import {AdminNav} from "./admin-nav";
import {adminVi as copy} from "@/i18n/admin-vi";
import {RefreshButton} from "@/modules/ui/refresh-button";

export function AdminShell({children,email,canModerate,canAdmin=true,showHeading=true,canFeedback=false}:{children:ReactNode;email:string;canModerate:boolean;canAdmin?:boolean;showHeading?:boolean;canFeedback?:boolean}) {
 const [open,setOpen]=useState(false),[collapsed,setCollapsed]=useState(false),[mobile,setMobile]=useState(false);
 const dialog=useRef<HTMLDialogElement>(null),menu=useRef<HTMLButtonElement>(null),sidebar=useRef<HTMLElement>(null);
 const path=usePathname(),query=useSearchParams();const tab=query.get('tab')??'overview';
 useEffect(()=>{setOpen(false);},[path,query]);
 useEffect(()=>{const media=matchMedia('(max-width:767px)');const changed=()=>{setMobile(media.matches);if(!media.matches)setOpen(false);};changed();media.addEventListener('change',changed);return()=>media.removeEventListener('change',changed);},[]);
 useEffect(()=>{if(!open)return;const previous=document.body.style.overflow;document.body.style.overflow='hidden';return()=>{document.body.style.overflow=previous;};},[open]);
 useEffect(()=>{const key=(e:KeyboardEvent)=>{if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='k'){e.preventDefault();setOpen(false);dialog.current?.showModal();}if(e.key==='Escape'&&open){e.preventDefault();setOpen(false);menu.current?.focus();}};document.addEventListener('keydown',key);return()=>document.removeEventListener('keydown',key);},[open]);
 useEffect(()=>{if(!open)return;const links=sidebar.current?.querySelectorAll<HTMLElement>('a,button');links?.[0]?.focus();const trap=(e:KeyboardEvent)=>{if(e.key!=='Tab'||!links?.length)return;const first=links[0],last=links[links.length-1];if(e.shiftKey&&document.activeElement===first){e.preventDefault();last.focus();}else if(!e.shiftKey&&document.activeElement===last){e.preventDefault();first.focus();}};document.addEventListener('keydown',trap);return()=>{document.removeEventListener('keydown',trap);menu.current?.focus();};},[open]);
 return <div className="admin-v2" data-open={open} data-collapsed={collapsed}>
  {open&&<button className="admin-overlay" aria-label={copy.closeMenu} onClick={()=>{setOpen(false);menu.current?.focus();}}/>}
  <aside id="admin-sidebar" className="admin-sidebar" ref={sidebar} aria-label={copy.title} role={open?"dialog":undefined} aria-modal={open?true:undefined}>
   <div className="admin-brand"><ShieldCheck size={26}/><span>SportMap Admin</span>{open&&<button className="admin-menu-button ml-auto shrink-0" aria-label={copy.closeMenu} onClick={()=>{setOpen(false);menu.current?.focus();}}><X size={18}/></button>}</div>
   <AdminNav canModerate={canModerate} canAdmin={canAdmin} canFeedback={canFeedback}/>
   <div className="admin-sidebar-footer"><Link href="/account" prefetch={false} aria-label={email}><UserRound size={18}/><span className="admin-nav-label min-w-0 truncate">{email}</span></Link><form action={signOut}><button className="w-full" aria-label={participationVi.auth.signOut}><LogOut size={18}/><span className="admin-nav-label">{participationVi.auth.signOut}</span></button></form></div>
  </aside>
  <div className="admin-workspace" inert={open}>
   <div className="admin-topbar"><div className="admin-toolbar"><button ref={menu} className="admin-menu-button" aria-label={copy.toggleMenu} aria-controls="admin-sidebar" aria-expanded={mobile?open:!collapsed} onClick={()=>{if(mobile)setOpen(!open);else setCollapsed(!collapsed);}}><Menu size={19}/></button><span className="hidden md:inline text-sm font-semibold">{copy.title}</span></div><div className="admin-toolbar"><Link href="/" prefetch={false} className="admin-menu-button" aria-label={copy.backToSite}><ExternalLink size={18}/></Link><button className="admin-search" onClick={()=>dialog.current?.showModal()} aria-label={copy.quickSearch}><Search size={17}/><span className="hidden lg:inline">{copy.quickSearch}</span><kbd>⌘ K</kbd></button><RefreshButton/></div></div>
   <main className="admin-content">{showHeading&&path!=="/admin/feedback"&&<header><h1 className="font-bold">{copy.tabs[tab as keyof typeof copy.tabs]??copy.tabs.overview}</h1><p className="mt-2 text-sm text-slate-600">{copy.intro}</p></header>}{children}</main>
  </div>
  <dialog ref={dialog} aria-label={copy.quickSearch}><div className="mb-5 flex items-center justify-between"><h2 className="font-bold">{copy.quickSearch}</h2><button className="admin-menu-button" aria-label={copy.closeMenu} onClick={()=>dialog.current?.close()}><X size={18}/></button></div>{canAdmin?<form action="/admin" onSubmit={()=>dialog.current?.close()} className="grid gap-4"><label className="grid gap-2 text-sm">{copy.searchScope}<select name="tab" className="rounded-lg border p-3"><option value="users">{copy.tabs.users}</option><option value="games">{copy.tabs.games}</option><option value="venues">{copy.tabs.venues}</option><option value="audit">{copy.tabs.audit}</option></select></label><label className="grid gap-2 text-sm">{copy.search}<input name="q" maxLength={100} required className="rounded-lg border p-3"/></label><button className="primary-button justify-self-start">{copy.find}</button></form>:<Link className="filter-button" href="/moderation" onClick={()=>dialog.current?.close()}>{copy.moderation}</Link>}</dialog>
 </div>;
}
