"use client";
import {useRef,type ReactNode} from "react";
import {X} from "lucide-react";
import {adminVi as copy} from "@/i18n/admin-vi";
export function AdminRecordDrawer({title,children}:{title:string;children:ReactNode}){
 const dialog=useRef<HTMLDialogElement>(null);
 return <><button type="button" data-admin-action className="filter-button mt-3" onClick={()=>dialog.current?.showModal()}>{copy.action}</button><dialog ref={dialog} className="admin-record-dialog" aria-label={title} onClick={e=>{if(e.target===dialog.current)dialog.current?.close();}}><div className="flex items-start justify-between gap-4"><h2 className="wrap-anywhere font-bold">{title}</h2><button type="button" className="admin-menu-button shrink-0" aria-label={copy.closeMenu} onClick={()=>dialog.current?.close()}><X size={18}/></button></div>{children}</dialog></>;
}
