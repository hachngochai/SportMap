"use client";

import {createContext,useContext,type InputHTMLAttributes,type SelectHTMLAttributes,type TextareaHTMLAttributes,type ReactNode} from "react";
import {profileVi as copy} from "@/i18n/profile-vi";
import {playersVi} from "@/i18n/players-vi";
import {coreVi} from "@/i18n/core-vi";
import {sportDomains} from "@/modules/games/sport-domain";

export const ProfileErrors=createContext<readonly string[]>([]);
export const profileFieldId=(name:string)=>`profile-field-${name.replaceAll(".","-")}`;
export function profileErrorLabel(name:string){
  const [field,sport]=name.split(".");
  const labels:Record<string,string>={target_city:playersVi.region,target_cell:playersVi.city,sport_ids:playersVi.sports,sport_domains:copy.sports,sport_levels:coreVi.level,sport_preferences:playersVi.profilePreference,nickname:coreVi.nickname,introduction:coreVi.bio,availability:copy.schedule,target_time:playersVi.time,target_style:playersVi.style,discovery_mode:playersVi.visibility,area_note:playersVi.privateAddress};
  const label=labels[field]??copy.invalid;
  return sport?`${label} · ${sportDomains.find(item=>item.id===sport)?.label??copy.sports}`:label;
}
function useProfileError(name:string,description?:string){
  const invalid=useContext(ProfileErrors).includes(name);
  return invalid?{"aria-invalid":true as const,"aria-describedby":[description,`${profileFieldId(name)}-error`].filter(Boolean).join(" ")}:{};
}
export function ProfileField({name,children}:{name:string;children:ReactNode}){
  const props=useProfileError(name);
  return <div id={profileFieldId(name)} role="group" aria-label={profileErrorLabel(name)} {...props} tabIndex={-1} className="grid min-w-0 gap-2">
    {children}
    {props["aria-invalid"]&&<p id={props["aria-describedby"]} className="text-sm text-red-700 dark:text-red-300">{copy.fieldErrors[name.split(".")[0] as keyof typeof copy.fieldErrors]??copy.invalid}</p>}
  </div>;
}
export function ProfileInput({errorField,...props}:InputHTMLAttributes<HTMLInputElement>&{errorField:string}){
  return <input {...props} {...useProfileError(errorField,props["aria-describedby"])}/>;
}
export function ProfileTextarea({errorField,...props}:TextareaHTMLAttributes<HTMLTextAreaElement>&{errorField:string}){
  return <textarea {...props} {...useProfileError(errorField,props["aria-describedby"])}/>;
}
export function ProfileSelect({errorField,...props}:SelectHTMLAttributes<HTMLSelectElement>&{errorField:string}){
  return <select {...props} {...useProfileError(errorField,props["aria-describedby"])}/>;
}
