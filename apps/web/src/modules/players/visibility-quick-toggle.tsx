"use client";
import {useActionState} from "react";
import {setProfileVisibility} from "./actions";
import type {DiscoveryMode} from "./types";
import {profileVi as copy} from "@/i18n/profile-vi";
import {redesignVi} from "@/i18n/redesign-vi";
import {cueMascot} from "@/modules/ui/mascot-motion";
export function VisibilityQuickToggle({initial}:{initial:DiscoveryMode}){
 const [result,action,pending]=useActionState(setProfileVisibility,null);
 const mode=result?.status==="saved"?result.mode:initial;
 return <form action={action} onSubmit={() => cueMascot(mode !== "hidden" ? "peek_nudge" : "cheer_celebrate")} className="sm-profile-visibility">
  <button type="submit" role="switch" aria-checked={mode!=="hidden"} className="sm-profile-switch"
    name="mode" value={mode!=="hidden"?"hidden":"profile"} disabled={pending} aria-busy={pending}>
    <span className="sm-switch-track" aria-hidden="true"/>{redesignVi.profile.discoverable}
  </button>
  {mode==="area" && <p className="text-xs text-slate-600">{copy.area}</p>}
  {result&&<p role={result.status==="saved"?"status":"alert"} className="text-sm">{result.status==="saved"?copy.saved:copy.failed}</p>}
 </form>;
}
