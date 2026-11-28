"use client";
import {useEffect,useId,useRef,useState} from "react";
import {Compass,Flame,MapPin,Navigation,Search,Trophy,X} from "lucide-react";
import {uxV4Vi as copy} from "@/i18n/ux-v4-vi";
import {discoveryVi} from "@/i18n/discovery-vi";
import type {Suggestion,SuggestionResponse} from "./search-suggestions";
import {normalizePlaceName,validSearchText} from "./places";
import type {SearchArea} from "./search";
import {requestDeadline} from "../ui/request-deadline";

const cache=new Map<string,{at:number;data:SuggestionResponse}>();
const distFmt=new Intl.NumberFormat("vi-VN",{maximumFractionDigits:1});

export function suggestionLabel(item:Suggestion){
  switch(item.kind){
    case "sport":return item.label+(item.remainder?` · ${copy.text(item.remainder)}`:"");
    case "conditions":return item.sportLabel+" · "+item.region.label+(item.region.parentLabel?" · "+item.region.parentLabel:"");
    case "region":return item.region.label+(item.region.parentLabel?" · "+item.region.parentLabel:"");
    case "venue":return [item.venue.name,item.venue.area,item.venue.city].filter(Boolean).join(" · ");
    case "game":return item.label+" · "+item.area;
  }
}

function SuggestionRow({item}:{item:Suggestion}){
  switch(item.kind){
    case "venue":{
      const sub=[item.venue.area,item.venue.city].filter((part,idx,arr)=>part&&arr.indexOf(part)===idx).join(" · ");
      return <div className="sm-suggestion-row">
        <span className="sm-suggestion-icon sm-suggestion-icon-venue" aria-hidden="true"><MapPin size={15}/></span>
        <span className="sm-suggestion-body">
          <span className="sm-suggestion-title">{item.venue.name}</span>
          {sub&&<span className="sm-suggestion-sub">{sub}</span>}
        </span>
        {typeof item.distanceKm==="number"&&<span className="sm-suggestion-dist">{distFmt.format(item.distanceKm)} km</span>}
      </div>;
    }
    case "region":
      return <div className="sm-suggestion-row">
        <span className="sm-suggestion-icon sm-suggestion-icon-region" aria-hidden="true"><Navigation size={14}/></span>
        <span className="sm-suggestion-body">
          <span className="sm-suggestion-title">{item.region.label}</span>
          {item.region.parentLabel&&<span className="sm-suggestion-sub">{item.region.parentLabel}</span>}
        </span>
      </div>;
    case "conditions":
      return <div className="sm-suggestion-row">
        <span className="sm-suggestion-icon sm-suggestion-icon-sport" aria-hidden="true"><Compass size={15}/></span>
        <span className="sm-suggestion-body">
          <span className="sm-suggestion-title">{item.sportLabel} · {item.region.label}</span>
          {item.region.parentLabel&&<span className="sm-suggestion-sub">{item.region.parentLabel}</span>}
        </span>
      </div>;
    case "sport":
      return <div className="sm-suggestion-row">
        <span className="sm-suggestion-icon sm-suggestion-icon-sport" aria-hidden="true"><Trophy size={14}/></span>
        <span className="sm-suggestion-body">
          <span className="sm-suggestion-title">{item.label}</span>
          {item.remainder&&<span className="sm-suggestion-sub">{copy.text(item.remainder)}</span>}
        </span>
      </div>;
    case "game":
      return <div className="sm-suggestion-row">
        <span className="sm-suggestion-icon sm-suggestion-icon-game" aria-hidden="true"><Flame size={15}/></span>
        <span className="sm-suggestion-body">
          <span className="sm-suggestion-title">{item.label}</span>
          {item.area&&<span className="sm-suggestion-sub">{item.area}</span>}
        </span>
      </div>;
  }
}

function areaCacheKey(area?:SearchArea){
  if(!area)return "";
  if(area.mode==="radius")return `r:${area.center.lng.toFixed(2)}:${area.center.lat.toFixed(2)}:${area.radiusKm}`;
  if(area.mode==="region")return `g:${area.regionId}`;
  return `b:${area.bounds.west.toFixed(2)}:${area.bounds.south.toFixed(2)}:${area.bounds.east.toFixed(2)}:${area.bounds.north.toFixed(2)}`;
}

export function UnifiedSearch({
  value,
  onText,
  onSelect,
  compact=false,
  area,
  sportId,
}:{
  value:string;
  onText:(text:string)=>void;
  onSelect:(item:Suggestion)=>void;
  compact?:boolean;
  area?:SearchArea;
  sportId?:string;
}){
  const id=useId(),[draft,setDraft]=useState(value),[open,setOpen]=useState(false),[active,setActive]=useState(-1),[items,setItems]=useState<Suggestion[]>([]),[status,setStatus]=useState<"idle"|"pending"|"done"|"error">("idle"),[composing,setComposing]=useState(false),[ready,setReady]=useState(false);
  const request=useRef<AbortController|null>(null),input=useRef<HTMLInputElement>(null),root=useRef<HTMLDivElement>(null);
  const term=draft.trim().replace(/\s+/g," "),valid=validSearchText(term);
  const scopeKey=areaCacheKey(area)+"|"+(sportId??"");

  useEffect(()=>setReady(true),[]);
  useEffect(()=>{setDraft(value);},[value]);
  useEffect(()=>{if(open&&active>=0)document.getElementById(id+'-option-'+active)?.scrollIntoView({block:'nearest',inline:'nearest'});},[active,open,id]);
  const close=()=>{request.current?.abort();setOpen(false);setActive(-1);};

  useEffect(()=>{
    request.current?.abort();setActive(-1);setItems([]);
    if(!open||composing||!valid||term.length<2){setStatus("idle");return;}
    const controller=new AbortController();request.current=controller;
    const key=normalizePlaceName(term)+"#"+scopeKey;
    const hit=cache.get(key);
    if(hit&&Date.now()-hit.at<60000){setItems(hit.data.suggestions);setStatus("done");return;}
    setStatus("pending");
    const timer=setTimeout(async()=>{
      const deadline=requestDeadline(controller.signal,8000);
      try {
        const body=area||sportId?{query:term,...(area?{area}:{}),...(sportId?{sportId}:{})}:term;
        const response=await fetch('/api/discovery/suggestions',{
          method:'POST',
          headers:{'Content-Type':'application/json'},
          body:JSON.stringify(body),
          signal:deadline.signal,
          cache:'no-store',
        });
        if(!response.ok)throw new Error();
        const data=await response.json() as SuggestionResponse;
        if(controller.signal.aborted)return;
        setItems(data.suggestions);setStatus("done");
        cache.delete(key);cache.set(key,{at:Date.now(),data});
        if(cache.size>40)cache.delete(cache.keys().next().value!);
      } catch {if(!controller.signal.aborted)setStatus("error");}
      finally {deadline.dispose();}
    },160);
    return()=>{clearTimeout(timer);controller.abort();};
  },[term,valid,open,composing,scopeKey,area,sportId]);

  useEffect(()=>{
    const outside=(event:PointerEvent)=>{if(event.target instanceof Node&&!root.current?.contains(event.target))close();};
    document.addEventListener('pointerdown',outside);
    return()=>{document.removeEventListener('pointerdown',outside);request.current?.abort();};
  },[]);

  const text=()=>{if(composing)return;if(!valid){input.current?.focus();return;}close();onText(term);};
  const clearInput=()=>{
    request.current?.abort();
    setDraft("");setItems([]);setStatus("idle");setActive(-1);setOpen(false);
    if(value)onText("");
    input.current?.focus({preventScroll:true});
  };
  const choose=(item:Suggestion)=>{close();setDraft(item.kind==="sport"?item.remainder:"");onSelect(item);input.current?.focus({preventScroll:true});};
  const groups=["conditions","sport","venue","region","game"] as const;
  const sorted=groups.flatMap(kind=>items.filter(item=>item.kind===kind));

  return <div ref={root} className="unified-search">
    <label htmlFor={id} className={compact?"sr-only":"text-sm font-semibold"}>{copy.search}</label>
    <div className="search-controls">
      <div className="search-input">
        <Search className={compact?"hidden sm:block":undefined} size={19} aria-hidden="true"/>
        <input
          ref={input}
          id={id}
          type="search"
          role="combobox"
          aria-autocomplete="list"
          aria-expanded={open&&valid&&term.length>=2}
          aria-controls={id+"-options"}
          aria-activedescendant={open&&sorted[active]?id+"-option-"+active:undefined}
          aria-describedby={id+"-help"}
          value={draft}
          readOnly={!ready}
          maxLength={100}
          placeholder={compact?copy.search:undefined}
          aria-invalid={!valid||undefined}
          aria-errormessage={!valid?id+"-error":undefined}
          onChange={e=>{
            const next=e.target.value;
            setDraft(next);setOpen(true);setActive(-1);
            if(!next.trim()&&value)onText("");
          }}
          onFocus={()=>setOpen(true)}
          onCompositionStart={()=>setComposing(true)}
          onCompositionEnd={()=>setComposing(false)}
          onBlur={event=>{if(event.relatedTarget instanceof Node&&!root.current?.contains(event.relatedTarget))close();}}
          onKeyDown={event=>{
            if(event.nativeEvent.isComposing||composing)return;
            if(event.key==='Escape'){event.preventDefault();close();}
            else if(event.key==='ArrowDown'||event.key==='ArrowUp'){event.preventDefault();setOpen(true);setActive(i=>sorted.length?Math.max(0,Math.min(sorted.length-1,i+(event.key==='ArrowDown'?1:-1))):-1);}
            else if(event.key==='Enter'){event.preventDefault();if(open&&active>=0&&sorted[active])choose(sorted[active]);else text();}
          }}
        />
        {draft.length>0&&(
          <button
            type="button"
            className="sm-search-clear"
            aria-label={copy.removeText}
            onPointerDown={e=>e.preventDefault()}
            onClick={clearInput}
          >
            <X size={15} aria-hidden="true"/>
          </button>
        )}
      </div>
      <button type="button" className="filter-button min-w-11" aria-label={copy.searchSubmit} disabled={!ready||composing||!valid} onClick={text}>
        {compact&&<Search size={19} className="sm-hidden sm:hidden" aria-hidden="true"/>}
        <span className={compact?"hidden sm:inline":undefined}>{copy.searchSubmit}</span>
      </button>
    </div>
    <p id={id+"-help"} className={compact?"sr-only":"mt-1 text-xs text-slate-600"}>{copy.searchHelp}</p>
    {!valid&&<p id={id+"-error"} role="alert" className="text-sm text-red-800">{copy.invalidSearch}</p>}
    {open&&valid&&term.length>=2&&<div className="suggestions-panel">
      <div id={id+"-options"} role="listbox" aria-label={copy.search}>
        {groups.map(kind=>{
          const rows=sorted.filter(item=>item.kind===kind);
          return rows.length?<div role="group" aria-label={copy.groups[kind]} key={kind}>
            <p className="suggestion-heading" aria-hidden="true">{copy.groups[kind]}</p>
            {rows.map(item=>{
              const index=sorted.indexOf(item);
              return <div role="option" id={id+"-option-"+index} aria-selected={active===index} key={index} onPointerDown={e=>e.preventDefault()} onClick={()=>choose(item)} className="suggestion-option">
                <SuggestionRow item={item}/>
              </div>;
            })}
          </div>:null;
        })}
      </div>
      {(status==="pending"||status==="error"||(status==="done"&&!items.length))&&(
        <p role="status" className="text-sm p-2 text-slate-600">
          {status==="pending"?copy.pending:status==="error"?copy.unavailable:copy.empty}
        </p>
      )}
      <button type="button" className="sm-action-link sm-suggestion-footer" onPointerDown={e=>e.preventDefault()} onClick={text}>
        <Search size={14} aria-hidden="true"/>
        {copy.text(draft)}
        {area?.mode==="radius"&&<span className="ml-auto text-xs text-slate-500">{discoveryVi.radiusScope(area.radiusKm)}</span>}
      </button>
    </div>}
  </div>;
}
