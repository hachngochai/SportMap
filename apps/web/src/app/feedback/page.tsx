import Link from "next/link";
import {notFound} from "next/navigation";
import {z} from "zod";
import {v6Capabilities} from "@/config/v6";
import {getSessionUser} from "@/modules/auth/server";
import {PageContainer,PageHeader} from "@/modules/ui/page";
import {feedbackVi as copy} from "@/i18n/feedback-vi";
import {loadFeedback} from "@/modules/feedback/service";
import {feedbackCursor,feedbackPageHref} from "@/modules/feedback/pagination";
import {FeedbackTrigger} from "@/modules/feedback/trigger";
import {LiveRouteRefresh} from "@/modules/live/provider";

export const metadata = {robots:{index:false,follow:false}};
export const unstable_dynamicStaleTime = 0;

export default async function FeedbackPage({searchParams}: {searchParams:Promise<{before?:string;before_at?:string;ticket?:string}>}) {
  const [capability, query, user] = await Promise.all([v6Capabilities(), searchParams, getSessionUser()]);
  if (!capability.feedback) notFound();
  const before = feedbackCursor.safeParse(query);
  const focus = z.uuid().safeParse(query.ticket);
  if (!before.success || (query.ticket!==undefined&&!focus.success)) notFound();
  const data = user ? await loadFeedback(before.data,focus.data??null) : null;
  return <PageContainer>
    <PageHeader title={user?copy.history:copy.heading} action={<FeedbackTrigger/>}/>
    <section className="v6-panel max-w-3xl">
      <p className="max-w-prose text-sm leading-relaxed text-slate-700">{user?copy.member:copy.guest}</p>
      <div className="mt-4 flex flex-wrap items-center gap-3">
        <FeedbackTrigger/>
      </div>
    </section>
    {user&&<>
      <LiveRouteRefresh/>
      {!data ? <p role="alert" className="text-sm text-red-800">{copy.errors.unavailable}</p> :
        data.cursorExpired ? <p className="mt-4" role="status">{copy.cursorExpired}</p> :
        !data.rows.length ? <p className="mt-4">{copy.empty}</p> :
        <ul className="mt-4 grid max-w-3xl gap-3">{data.rows.map(ticket => <li key={ticket.id} className="v6-panel">
          <p className="text-sm font-bold text-emerald-800">{copy.states[ticket.status]}</p>
          <p className="mt-2 whitespace-pre-wrap wrap-anywhere">{ticket.message}</p>
          {ticket.hasImage&&<a className="sm-action-link" href={`/api/feedback/${ticket.id}/image`} target="_blank" rel="noreferrer">{copy.preview}</a>}
          {ticket.reply&&<div className="mt-3 rounded-xl bg-emerald-50 p-3">
            <p className="text-sm font-semibold">{copy.reply}</p>
            <p className="mt-1 whitespace-pre-wrap wrap-anywhere">{ticket.reply}</p>
          </div>}
        </li>)}</ul>}
      {data?.next&&<Link className="filter-button mt-4" prefetch={false} href={feedbackPageHref("/feedback",data.next,data.nextSubmittedAt)}>{copy.more}</Link>}
      {(focus.success || data?.cursorExpired)&&<Link className="filter-button mt-4" prefetch={false} href="/feedback">{copy.history}</Link>}
    </>}
  </PageContainer>;
}
