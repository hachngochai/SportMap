import {notFound} from "next/navigation";
import Link from "next/link";
import {v6Capabilities} from "@/config/v6";
import {readSessionBoundary} from "@/modules/auth/server";
import {requireUser} from "@/modules/auth/guard";
import {feedbackVi as copy} from "@/i18n/feedback-vi";
import {feedbackCursor,feedbackPageHref} from "@/modules/feedback/pagination";
import {loadOperatorFeedback} from "@/modules/feedback/service";
import {OperatorTicketForm} from "@/modules/feedback/operator-ticket-form";
import {v6Vi} from "@/i18n/v6-vi";

const date = new Intl.DateTimeFormat("vi-VN",{dateStyle:"medium",timeStyle:"short",timeZone:"Asia/Ho_Chi_Minh"});

export default async function AdminFeedbackPage({searchParams}: {searchParams:Promise<{before?:string;before_at?:string}>}) {
  if (!(await v6Capabilities()).feedback) notFound();
  const {client} = await requireUser("/admin/feedback");
  if ((await client.rpc("sportmap_is_admin")).data!==true) notFound();
  const before = feedbackCursor.safeParse(await searchParams);
  if (!before.success) notFound();
  const [list,boundary] = await Promise.all([loadOperatorFeedback(before.data),readSessionBoundary()]);
  return <section className="mt-5 grid gap-3" aria-labelledby="feedback-inbox-title">
    <h1 id="feedback-inbox-title" className="text-2xl font-bold">{copy.admin.title}</h1>
    {!list ? <p role="alert">{copy.admin.unavailable}</p> : list.cursorExpired ? <p role="status">{copy.cursorExpired}</p> : !list.rows.length ? <p>{copy.empty}</p> : list.rows.map(ticket => (
      <details className="v6-panel" key={ticket.id}>
        <summary className="cursor-pointer text-sm font-bold">
          {copy.states[ticket.status]} · {ticket.kind?copy.kinds[ticket.kind]:copy.title} · {date.format(new Date(ticket.submittedAt))}
          <span className="block truncate font-normal text-slate-600">{ticket.message}</span>
        </summary>
        <div className="mt-3 grid gap-4">
          <p className="whitespace-pre-wrap wrap-anywhere">{ticket.message}</p>
          <dl className="grid gap-1 text-sm text-slate-600">
            <div><dt className="font-semibold">{copy.admin.id}</dt><dd>{ticket.id}</dd></div>
            <div><dt className="sr-only">{copy.context}</dt>
              <dd>{ticket.guest?copy.admin.guest:copy.admin.member} · {ticket.context.route} · {ticket.context.version} · {v6Vi.palettes[ticket.context.palette]} · {copy.devices[ticket.context.device]}</dd>
            </div>
            {ticket.contact&&<div><dt className="font-semibold">{copy.email}</dt><dd>{ticket.contact}</dd></div>}
          </dl>
          {ticket.hasImage&&<a className="sm-action-link justify-self-start" href={`/api/feedback/${ticket.id}/image`} target="_blank" rel="noreferrer">{copy.preview}</a>}
          {ticket.audit.length>0&&<details>
            <summary className="cursor-pointer text-sm font-semibold">{copy.admin.history}</summary>
            <ul className="grid gap-2 text-sm text-slate-600">
              {ticket.audit.map((item,index)=><li key={item.createdAt+index}>
                {date.format(new Date(item.createdAt))} · {copy.states[item.change.from]} → {copy.states[item.change.to]}
                {item.actor&& " · "+item.actor}
                {item.note&&<p className="whitespace-pre-wrap wrap-anywhere">{item.note}</p>}
              </li>)}
            </ul>
          </details>}
          <OperatorTicketForm key={ticket.revision} ticket={ticket} assignees={list.assignees} boundary={boundary??null}/>
        </div>
      </details>
    ))}
    {list?.next&&<Link className="filter-button justify-self-start" prefetch={false}
      href={feedbackPageHref("/admin/feedback",list.next,list.nextSubmittedAt)}>{copy.more}</Link>}
    {list?.cursorExpired&&<Link className="filter-button justify-self-start" prefetch={false} href="/admin/feedback">{copy.firstPage}</Link>}
  </section>;
}
