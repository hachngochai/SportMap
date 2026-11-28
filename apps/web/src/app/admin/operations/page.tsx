import Link from "next/link";
import { notFound } from "next/navigation";
import { PageBackButton } from "@/app/page-back-button";
import { sessionLocationsEnabled } from "@/config/session-locations";
import { adminVi } from "@/i18n/admin-vi";
import { operationsVi as copy } from "@/i18n/operations-vi";
import { requireUser } from "@/modules/auth/guard";
import { operationsState } from "@/modules/admin/operations";
import { discoveryCountryCode } from "@/modules/map/country-config";

function Counts({ items }: { items: [string, number][] }) {
  return <dl className="my-3 grid grid-cols-2 gap-3 text-sm">
    {items.map(([label, count]) => <div key={label} className="min-w-0">
      <dt className="text-slate-700">{label}</dt><dd className="mt-1 text-lg font-bold tabular-nums">{count}</dd>
    </div>)}
  </dl>;
}

export default async function OperationsPage() {
  if (!await sessionLocationsEnabled()) notFound();
  const { client } = await requireUser("/admin/operations");
  const result = await client.rpc("sportmap_admin_operations", { target_country: discoveryCountryCode() });
  if (result.error?.code === "42501" || (!result.error && result.data === null)) notFound();
  if (result.error) throw new Error("Unable to load V5 operations.");
  const data = operationsState.parse(result.data);
  const format = new Intl.DateTimeFormat("vi-VN", { timeZone: "Asia/Ho_Chi_Minh", dateStyle: "medium", timeStyle: "short" });
  const date = (value: string) => <time dateTime={value}>{format.format(new Date(value))}</time>;
  return <section className="min-w-0">
    <PageBackButton href="/admin" label={adminVi.tabs.overview} />
    <h1 className="mt-3 text-3xl font-bold">{copy.heading}</h1>
    <p className="mt-2 text-sm text-slate-700">{copy.intro}</p>
    <div className="mt-4 grid gap-3 lg:grid-cols-2">
      <section className="admin-kpi">
        <h2 className="admin-section-title">{copy.venue}</h2>
        <Counts items={[[copy.pending, data.venues.pending], [copy.aged, data.venues.aged], [copy.unassigned, data.venues.unassigned]]} />
        {data.venues.oldest && <p className="mb-3 text-sm">{copy.oldest} {date(data.venues.oldest)}</p>}
        <Link className="filter-button min-h-11" href="/admin/venues" prefetch={false}>{copy.openVenues}</Link>
      </section>
      <section className="admin-kpi">
        <h2 className="admin-section-title">{copy.moderation}</h2>
        <Counts items={[[copy.reports, data.reports], [copy.attendance, data.attendanceCases]]} />
        {data.canModerate && <Link className="filter-button min-h-11" href="/moderation" prefetch={false}>{copy.openModeration}</Link>}
      </section>
      <section className="admin-kpi">
        <h2 className="admin-section-title">{copy.jobs}</h2>
        <Counts items={[[copy.groupCalendarDue, data.groupCalendarDue]]} />
        {data.lastDueRun ? <p className="text-sm">{copy.lastJob} · {date(data.lastDueRun.at)} · {data.lastDueRun.ms} ms</p>
          : <p className="text-sm">{copy.noRun}</p>}
      </section>
      <section className="admin-kpi">
        <h2 className="admin-section-title">{copy.email}</h2>
        <p className="text-sm font-semibold">{data.email.enabled ? copy.emailOn : copy.emailOff}</p>
        <Counts items={[[copy.due, data.email.due], [copy.retrying, data.email.retrying], [copy.sending, data.email.sending], [copy.failed, data.email.failed]]} />
        {data.email.oldestPending && <p className="mb-2 text-sm">{copy.oldest} {date(data.email.oldestPending)}</p>}
        <p className="text-sm text-slate-700">{copy.emailHelp}</p>
      </section>
      <section className="admin-kpi lg:col-span-2">
        <h2 className="admin-section-title">{copy.requests}</h2>
        <p className="text-sm font-semibold">{process.env.SPORTMAP_REQUEST_METRICS_ENABLED === "true" ? copy.requestMetricsActive : copy.requestMetricsOff}</p>
        <p className="mt-2 text-sm text-slate-700">{copy.requestDetails} {copy.requestId}</p>
      </section>
    </div>
  </section>;
}
