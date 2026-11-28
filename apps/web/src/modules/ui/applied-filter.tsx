"use client";
import {X} from "lucide-react";
export function AppliedFilter({label,detail,onEdit,onRemove,removeLabel,disabled=false}:{label:string;detail?:string;onEdit:(button:HTMLButtonElement)=>void;onRemove?:()=>void;removeLabel?:string;disabled?:boolean}){
 const full=label+(detail?" · "+detail:"");
 return <div className={"applied-filter "+(onRemove?"is-applied ":"")+(detail?"has-detail":"")}><button type="button" disabled={disabled} aria-label={full} title={full} onClick={event=>onEdit(event.currentTarget)}>{detail?<><span className="filter-primary-label">{label}</span><span>{detail}</span></>:label}</button>{onRemove&&<button type="button" className="remove-filter" aria-label={removeLabel} onClick={onRemove}><X size={16} aria-hidden="true"/></button>}</div>;
}
