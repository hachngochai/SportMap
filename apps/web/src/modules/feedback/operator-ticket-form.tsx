"use client";

import {useActionState} from "react";
import {feedbackVi as copy} from "@/i18n/feedback-vi";
import {v6Vi} from "@/i18n/v6-vi";
import type {Assignee,OperatorTicket} from "./contract";
import {updateOperatorFeedback,type OperatorFeedbackResult} from "./operator-actions";

export function OperatorTicketForm({ticket,assignees,boundary}: {ticket:OperatorTicket;assignees:Assignee[];boundary:string|null}) {
  const action = updateOperatorFeedback.bind(null,ticket.id,ticket.revision,boundary);
  const [status,save,busy] = useActionState(action,null as OperatorFeedbackResult);
  const [deleted,remove,deleting] = useActionState(action,null as OperatorFeedbackResult);
  return <div className="grid gap-4">
    <form action={save} className="grid gap-3" onReset={event => event.preventDefault()}>
      <fieldset disabled={busy||deleting} className="grid gap-3">
        <legend className="sr-only">{copy.admin.status}</legend>
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="field-label">{copy.admin.status}<select name="status" defaultValue={ticket.status}>
            {Object.entries(copy.states).map(([value,label])=><option key={value} value={value}>{label}</option>)}
          </select></label>
          <label className="field-label">{copy.admin.assignee}<select name="assignee" defaultValue={ticket.assignedTo??""}>
            <option value="">{copy.admin.unassigned}</option>
            {assignees.map(assignee=><option key={assignee.id} value={assignee.id}>{assignee.label}</option>)}
          </select></label>
        </div>
        <label className="field-label">{copy.admin.tags}<input name="tags" maxLength={250} defaultValue={ticket.tags.join(", ")}/>
          <span className="text-xs text-slate-600">{copy.admin.tagsHelp}</span></label>
        <label className="field-label">{copy.admin.merge}<input name="merge" maxLength={36} defaultValue={ticket.mergedInto??""}/>
          <span className="text-xs text-slate-600">{copy.admin.mergeHelp}</span></label>
        <label className="field-label">{copy.admin.note}<textarea name="note" rows={2} maxLength={1500}/></label>
        <label className="field-label">{copy.admin.reply}<textarea name="reply" rows={3} maxLength={1500} defaultValue={ticket.reply??""}/></label>
        <button className="primary-button justify-self-start">{busy?v6Vi.saving:v6Vi.save}</button>
      </fieldset>
      {status && <p role={status==="saved"?"status":"alert"} className="text-sm">{status==="saved"?v6Vi.saved:copy.errors[status]}</p>}
    </form>
    <details className="border-t border-slate-200">
      <summary className="cursor-pointer text-sm font-semibold text-red-800">{copy.admin.remove}</summary>
      <form action={remove} className="grid gap-2">
        <fieldset disabled={busy||deleting} className="grid gap-2">
          <legend className="sr-only">{copy.admin.remove}</legend>
          <input type="hidden" name="operation" value="delete"/>
          <label className="field-label">{copy.admin.reason}<input name="reason" required minLength={3} maxLength={160}/></label>
          <label className="flex min-h-11 items-center gap-2 text-sm"><input type="checkbox" name="confirmed" required/>{copy.admin.confirm}</label>
          <button className="filter-button justify-self-start">{copy.admin.remove}</button>
        </fieldset>
        {deleted && deleted!=="saved" && <p role="alert" className="text-sm text-red-800">{copy.errors[deleted]}</p>}
      </form>
    </details>
  </div>;
}
