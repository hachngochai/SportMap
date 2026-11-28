"use client";
import {useState} from "react";
import {playersVi} from "@/i18n/players-vi";
import {profileVi as copy} from "@/i18n/profile-vi";
import type {DiscoveryMode} from "./types";
export function DiscoveryVisibility({initial}:{initial:DiscoveryMode}){
 const [mode,setMode]=useState(initial);
 return <fieldset id="profile-privacy" className="grid gap-3"><legend className="mb-2 text-lg font-bold">{playersVi.visibility}</legend>
  <input type="hidden" name="discovery_mode" value={mode}/>
  <label className="flex min-h-11 items-center gap-3 font-semibold"><input type="checkbox" checked={mode==="profile"} onChange={e=>setMode(e.target.checked?"profile":"hidden")}/>{copy.visible}</label>
  <p role="status" className="text-sm text-slate-600">{mode==="profile"?copy.publicModeHelp:playersVi.discoveryModes[mode].help}</p>
  <details open={mode==="area"?true:undefined}><summary className="cursor-pointer py-2 text-sm">{copy.area}</summary><label className="mt-2 flex min-h-11 items-center gap-3 text-sm"><input type="checkbox" checked={mode==="area"} onChange={e=>setMode(e.target.checked?"area":"hidden")}/>{playersVi.discoveryModes.area.label}</label></details>
 </fieldset>;
}
