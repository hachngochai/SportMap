"use client";

import {useEffect,useRef,useState} from "react";
import Link from "next/link";
import {X} from "lucide-react";
import {FilterDialog} from "@/modules/ui/filter-dialog";
import {PinoArt} from "@/modules/ui/pino-art";
import {MascotCelebration} from "@/modules/ui/mascot-celebration";
import {v6Vi} from "@/i18n/v6-vi";
import {feedbackVi as copy} from "@/i18n/feedback-vi";
import {aaVi} from "@/i18n/aa-vi";
import {feedbackInput, feedbackRoute, type FeedbackContext, type FeedbackInput} from "./contract";
import {emptyFeedback,reconcileFeedbackDraft,writeFeedbackDraft,type FeedbackDraft} from "./draft";
import {requestDeadline} from "../ui/request-deadline";

type ErrorStatus = keyof typeof copy.errors;

export function FeedbackLauncher({boundary,member,palette,version,path,returnFocus,onClose}: {
  boundary:string|null; member:boolean; palette:FeedbackContext["palette"]; version:string; path:string;
  returnFocus:HTMLElement|null; onClose:()=>void;
}) {
  const form = useRef<HTMLFormElement>(null);
  const [context] = useState<FeedbackContext>(() => ({
    route:feedbackRoute(path), version,palette,device:matchMedia("(max-width: 720px)").matches?"mobile":"desktop",
  }));
  const [draft,setDraft] = useState<FeedbackDraft>(emptyFeedback);
  const [busy,setBusy] = useState(false);
  const [preparing,setPreparing] = useState(false);
  const [sent,setSent] = useState(false);
  const [error,setError] = useState<ErrorStatus|null>(null);
  const request = useRef<AbortController|null>(null);
  const generation = useRef(0);

  useEffect(() => {
    setDraft(reconcileFeedbackDraft(boundary));
    return () => { generation.current++; request.current?.abort(); };
  }, [boundary]);

  function update(next:FeedbackDraft) {
    setDraft(next);
    writeFeedbackDraft(boundary,next);
  }
  function close() {
    if (busy) return;
    generation.current++;
    setPreparing(false);
    onClose();
  }

  async function submit() {
    if (request.current || preparing || sent) return;
    const payload = feedbackInput.safeParse(draft.attempt ?? {
      id:crypto.randomUUID(),boundary,message:draft.message,kind:draft.kind,contact:draft.contact,
      email:!member&&draft.contact?draft.email:null,context,image:draft.image,
    });
    if (!payload.success) { setError("invalid"); return; }
    const id = generation.current;
    const controller = new AbortController();
    request.current = controller;
    setBusy(true);
    setError(null);
    update({...draft,attempt:payload.data});
    const deadline = requestDeadline(controller.signal,12_000);
    try {
      const response = await fetch("/api/feedback",{
        method:"POST",headers:{"Content-Type":"application/json"},cache:"no-store",body:JSON.stringify(payload.data),
        signal:deadline.signal,
      });
      const result = await response.json().catch(() => ({status:response.status===429?"limited":"unavailable"}));
      if (id !== generation.current) return;
      if (response.ok && result.status === "saved") {
        update(emptyFeedback);
        setSent(true);
        return;
      }
      const status = Object.hasOwn(copy.errors,result.status) ? result.status as ErrorStatus : "unavailable";
      setError(status);
      if (["invalid","invalid_image"].includes(status)) update({...draft,attempt:null});
    } catch {
      if (id === generation.current) setError("unavailable");
    } finally {
      deadline.dispose();
      if (request.current === controller) request.current = null;
      if (id === generation.current) setBusy(false);
    }
  }
  const visibleContext = draft.attempt?.context ?? context;
  return <FilterDialog title={copy.heading} className="v6-feedback-sheet" onCancel={close}
      returnFocus={returnFocus} onApply={() => form.current?.requestSubmit()} canApply={!busy && !preparing && draft.message.trim().length>=3}
      applyLabel={busy?copy.sending:draft.attempt?v6Vi.retry:copy.send} hideApply={sent} closeLabel={copy.close}
      cancelLabel={sent?copy.close:aaVi.cancel}>
      {sent ? <div className="grid gap-2">
        <MascotCelebration/><PinoArt pose="cheer" trick="somersault" trickKey={1} autonomous size={98} className="sm-feedback-pino"/>
        <p role="status" className="font-semibold">{member?copy.sent:copy.guestSent}</p>
        {member&&<Link href="/feedback" prefetch={false} className="sm-action-link justify-self-start">{copy.history}</Link>}
      </div> : <form ref={form} onSubmit={event => {event.preventDefault(); void submit();}} className="grid min-w-0 gap-4">
        <p className="text-sm text-slate-600">{member?copy.member:copy.guest}</p>
        <fieldset disabled={busy||!!draft.attempt} className="grid gap-3">
          <legend className="sr-only">{copy.heading}</legend>
          <label className="field-label">{copy.message}
            <textarea name="message" value={draft.message} rows={4} minLength={3} maxLength={1500} required
              aria-describedby="feedback-message-help" onChange={event => update({...draft,message:event.target.value})}/>
          </label>
          <p id="feedback-message-help" className="text-xs text-slate-600">{copy.messageHelp}</p>
          <label className="field-label">{copy.kind}
            <select value={draft.kind??""} onChange={event => update({...draft,kind:(event.target.value||null) as FeedbackInput["kind"]})}>
              <option value="">{copy.optional}</option>
              {Object.entries(copy.kinds).map(([value,label]) => <option key={value} value={value}>{label}</option>)}
            </select>
          </label>
          <label className="v6-file-trigger cursor-pointer">
            <span className="filter-button">{copy.image}</span>
            <input className="sr-only" type="file" accept="image/jpeg,image/png,image/webp" disabled={preparing} onChange={async event => {
              const input = event.currentTarget;
              const file = input.files?.[0];
              input.value = "";
              if (!file) return;
              const id = generation.current;
              setPreparing(true);setError(null);
              try {
                const {prepareFeedbackImage}=await import("./image-preview");
                const image = await prepareFeedbackImage(file);
                if (id===generation.current) {
                  setDraft(current => {
                    const next = {...current,image};
                    writeFeedbackDraft(boundary,next);
                    return next;
                  });
                }
              } catch { if(id===generation.current) setError("invalid_image"); }
              finally { if(id===generation.current) setPreparing(false); }
            }}/>
          </label>
          <p className="text-xs text-slate-600">{copy.imageHelp}</p>
          {draft.image&&<div className="flex items-start gap-2">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img className="v6-feedback-thumb" src={"data:image/png;base64,"+draft.image} alt={copy.preview} width="104" height="80"/>
            <button type="button" className="sm-action-link" onClick={() => update({...draft,image:null})}><X size={16} aria-hidden="true"/>{copy.remove}</button>
          </div>}
          <label className="flex min-h-11 items-center gap-2 text-sm"><input type="checkbox" checked={draft.contact}
            onChange={event => update({...draft,contact:event.target.checked,email:event.target.checked?draft.email:""})}/>{copy.contact}</label>
          {!member&&draft.contact&&<label className="field-label">{copy.email}<input type="email" required autoComplete="email" maxLength={254}
            value={draft.email} onChange={event=>update({...draft,email:event.target.value})}/></label>}
        </fieldset>
        {visibleContext&&<details>
          <summary className="cursor-pointer font-semibold">{copy.context}</summary>
          <dl className="grid gap-1 text-sm text-slate-600">
            {Object.entries({...visibleContext,palette:v6Vi.palettes[visibleContext.palette],device:copy.devices[visibleContext.device]}).map(([key,value]) =>
              <div key={key} className="flex flex-wrap gap-2"><dt>{copy.contextFields[key as keyof FeedbackContext]}</dt><dd>{value}</dd></div>)}
          </dl>
        </details>}
        <p className="text-xs text-slate-600">{copy.safety}</p>
        {error&&<p role="alert" className="text-sm text-red-800">{copy.errors[error]}</p>}
        {draft.attempt&&!busy&&<button type="button" className="sm-action-link justify-self-start"
          onClick={() => {update({...draft,attempt:null});setError(null);}}>{v6Vi.edit}</button>}
        <button type="submit" hidden/>
      </form>}
    </FilterDialog>;
}
