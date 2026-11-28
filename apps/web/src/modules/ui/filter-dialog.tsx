"use client";
import {useEffect,useRef,type ReactNode} from "react";
import {X} from "lucide-react";
import {aaVi as copy} from "@/i18n/aa-vi";

function revealField(body:HTMLElement,field:Element|null) {
  // Focusing the map during a touch can otherwise move the marker before click.
  if (!field?.matches("input,select,textarea") || !body.contains(field)) return;
  const bounds=body.getBoundingClientRect();
  const label=field.closest("label");
  const target=label && label.getBoundingClientRect().height<bounds.height-16 ? label : field;
  const rect=target.getBoundingClientRect();
  const above=rect.top-bounds.top-8;
  const below=rect.bottom-bounds.bottom+8;
  if (above<0 || (below>0 && rect.height>bounds.height-16)) body.scrollBy({top:above,behavior:"instant"});
  else if (below>0) body.scrollBy({top:below,behavior:"instant"});
}

export function FilterDialog({children,onCancel,onApply,canApply,title=copy.filters,returnFocus,applyLabel=copy.apply,closeLabel=copy.close,cancelLabel=copy.cancel,hideApply=false,className="",open=true}:{children:ReactNode;onCancel:()=>void;onApply:()=>void;canApply:boolean;title?:string;returnFocus?:HTMLElement|null;applyLabel?:string;closeLabel?:string;cancelLabel?:string;hideApply?:boolean;className?:string;open?:boolean}){
  const dialog=useRef<HTMLDialogElement>(null),opener=useRef<HTMLElement|null>(null);
  const body=useRef<HTMLDivElement>(null);
  const heading=useRef<HTMLHeadingElement>(null);
  useEffect(()=>{
    const panel=dialog.current;
    if (!panel || !open) return;
    opener.current=returnFocus??(document.activeElement instanceof HTMLElement?document.activeElement:null);
    const scroll=window.scrollY;
    if (!panel.open) panel.showModal();
    heading.current?.focus({preventScroll:true});
    const viewport=window.visualViewport;
    const resize=()=>{
      const height=viewport?.height??window.innerHeight;
      const top=Math.max(0,viewport?.offsetTop??0);
      const bottom=Math.max(0,window.innerHeight-height-top);
      panel.style.setProperty("--dialog-viewport",`${height}px`);
      panel.style.setProperty("--dialog-viewport-top",`${top}px`);
      panel.style.setProperty("--dialog-viewport-bottom",`${bottom}px`);
      if (body.current) revealField(body.current,document.activeElement);
    };
    resize();
    viewport?.addEventListener("resize",resize);
    viewport?.addEventListener("scroll",resize);
    return()=>{
      viewport?.removeEventListener("resize",resize);
      viewport?.removeEventListener("scroll",resize);
      if (panel.open) panel.close();
      opener.current?.focus({preventScroll:true});window.scrollTo({top:scroll,behavior:"instant"});
    };
  },[open]);
  return <dialog ref={dialog} className={"filter-dialog "+className} aria-label={title} onCancel={event=>{event.preventDefault();onCancel();}} onKeyDown={event=>{
    if(event.key!=="Tab")return;
    const items=[...event.currentTarget.querySelectorAll<HTMLElement>('a[href],button,input,select,textarea,summary,[tabindex]')].filter(el=>el.tabIndex>=0&&!el.matches(':disabled,[type="hidden"]')&&el.getClientRects().length>0);
    const first=items[0],last=items.at(-1);if(!first){event.preventDefault();return;}
    if(event.shiftKey&&document.activeElement===first){event.preventDefault();last?.focus();}
    else if(!event.shiftKey&&document.activeElement===last){event.preventDefault();first.focus();}
  }}
    onClick={event=>{if(event.target!==event.currentTarget)return;const rect=event.currentTarget.getBoundingClientRect();if(event.clientX<rect.left||event.clientX>rect.right||event.clientY<rect.top||event.clientY>rect.bottom)onCancel();}}>
    <header className="filter-dialog-header flex items-center justify-between gap-3 border-b border-slate-200 p-4"><h2 ref={heading} tabIndex={-1} className="text-xl font-bold">{title}</h2><button type="button" className="filter-button size-11 p-0" onClick={onCancel} aria-label={closeLabel}><X size={20}/></button></header>
    <div ref={body} className="filter-dialog-body" onFocusCapture={event=>revealField(event.currentTarget,event.target)}>{children}</div>
    <footer className="filter-dialog-footer"><button type="button" className="filter-button" onClick={onCancel}>{cancelLabel}</button>{!hideApply&&<button type="button" className="primary-button" disabled={!canApply} onClick={()=>{
      const invalid=[...(dialog.current?.querySelectorAll<HTMLInputElement>("input[data-filter-validate]")??[])].find(input=>!input.checkValidity());
      if(invalid){invalid.reportValidity();invalid.focus();return;}onApply();
    }}>{applyLabel}</button>}</footer>
  </dialog>;
}
