"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { UserRound, ChevronDown, Flag, LogOut, MessageSquarePlus, Settings2, ShieldCheck } from "lucide-react";
import {profileVi} from "@/i18n/profile-vi";
import {coreVi} from "@/i18n/core-vi";
import { accountVi } from "@/i18n/account-vi";
import { p0Vi } from "@/i18n/p0-vi";
import { participationVi } from "@/i18n/participation-vi";
import { signOut } from "@/modules/auth/actions";
import { PendingButton } from "./pending-button";
import { adminVi } from "@/i18n/admin-vi";
import { feedbackVi } from "@/i18n/feedback-vi";
import { openFeedback } from "@/modules/feedback/launch-request";

export function AccountMenu({ name, avatar, admin=false,moderator=false,feedback=false }: {
  name: string; avatar: boolean; admin?: boolean; moderator?: boolean; feedback?: boolean;
}) {
  const disclosure = useRef<HTMLDetailsElement>(null);
  const avatarImage = useRef<HTMLImageElement>(null);
  const [version, setVersion] = useState(0);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    // An SSR image can fail before React attaches its error listener.
    const img = avatarImage.current;
    if (img?.complete && img.naturalWidth === 0) setFailed(true);
  }, [avatar, version]);
  useEffect(() => {
    const outside = (event: PointerEvent) => {
      if (event.target instanceof Node && !disclosure.current?.contains(event.target) && disclosure.current) disclosure.current.open = false;
    };
    const changed = () => { setFailed(false); setVersion(value => value + 1); };
    document.addEventListener("pointerdown", outside);
    window.addEventListener("sportmap-avatar-changed", changed);
    return () => { document.removeEventListener("pointerdown", outside); window.removeEventListener("sportmap-avatar-changed", changed); };
  }, []);
  const close = () => { if (disclosure.current) disclosure.current.open = false; };
  return <div className="flex min-w-0 items-center gap-1"><Link href="/account" prefetch={false} className="account-identity flex min-h-11 min-w-0 items-center gap-2 rounded-lg px-1" aria-label={`${profileVi.title}: ${name}`}>
    {avatar && !failed ? <img ref={avatarImage} key={version} src={`/api/profile/avatar?v=${version}`} alt="" width={34} height={34} className="size-[34px] shrink-0 rounded-full object-cover" onError={()=>setFailed(true)}/>:<span className="grid size-[34px] shrink-0 place-items-center rounded-full bg-emerald-50"><UserRound aria-hidden="true" size={20}/></span>}
    <span className="min-w-0 max-w-20 truncate text-sm font-semibold sm:max-w-32">{name}</span>
  </Link><details ref={disclosure} className="account-disclosure relative shrink-0" onKeyDown={event => {
    if (event.key === "Escape") { close(); disclosure.current?.querySelector("summary")?.focus(); }
  }} onBlur={event => {
    // Touch/WebKit can blur to null between pointerdown and click. Closing
    // here removes the link before its activation. Real outside pointers are
    // handled above; keyboard traversal has a concrete relatedTarget.
    if (event.relatedTarget instanceof Node && !event.currentTarget.contains(event.relatedTarget)) close();
  }}>
    <summary aria-label={`${p0Vi.accountMenu}: ${name}`} className="account-trigger grid size-11 cursor-pointer list-none place-items-center rounded-lg focus-visible:outline-2">
      <span className="account-compact-label text-sm font-semibold" aria-hidden="true">{accountVi.account}</span>
      <ChevronDown size={18} aria-hidden="true" />
    </summary>
    <div className="account-popover sm-account-menu">
      <div className="sm-menu-group">
        <Link className="sm-menu-item" href="/account" prefetch={false} onClick={close}><UserRound size={18} aria-hidden="true"/>{profileVi.title}</Link>
        <Link className="sm-menu-item" href="/settings" prefetch={false} onClick={close}><Settings2 size={18} aria-hidden="true"/>{accountVi.settings}</Link>
        {feedback && <button className="sm-menu-item sm-feedback-fallback" type="button" aria-haspopup="dialog" onClick={() => {
          close();
          openFeedback(disclosure.current?.querySelector("summary") ?? null);
        }}><MessageSquarePlus size={18} aria-hidden="true"/>{feedbackVi.title}</button>}
      </div>
      {(admin || moderator) && <div className="sm-menu-group">
        {admin && <Link className="sm-menu-item" href="/admin" prefetch={false} onClick={close}><ShieldCheck size={18} aria-hidden="true"/>{adminVi.title}</Link>}
        {moderator && <Link className="sm-menu-item" href="/moderation" prefetch={false} onClick={close}><Flag size={18} aria-hidden="true"/>{coreVi.moderation}</Link>}
      </div>}
      <form action={signOut} className="sm-menu-group"><PendingButton className="sm-menu-item sm-menu-danger">
        <LogOut size={18} aria-hidden="true"/>{participationVi.auth.signOut}
      </PendingButton></form>
    </div>
  </details></div>;
}
