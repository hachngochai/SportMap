import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { aaEnabled } from "@/config/aa";
import { sessionLocationsEnabled } from "@/config/session-locations";
import { sessionTemplateVi as copy } from "@/i18n/session-template-vi";
import { createAuthClient, getSessionUser } from "@/modules/auth/server";
import { discoveryCountryCode } from "@/modules/map/country-config";
import { templateRows } from "@/modules/games/session-template";
import { templateId } from "@/modules/games/session-template-path";
import { SessionTemplateForm } from "@/modules/games/session-template-form";
import { sportDomain } from "@/modules/games/sport-domain";
import { PageContainer, PageHeader } from "@/modules/ui/page";

export default async function SessionTemplatesPage({ searchParams }: { searchParams: Promise<{ before?: string | string[] }> }) {
  const { before } = await searchParams;
  const cursor = before === undefined ? null : templateId.safeParse(before);
  if (cursor && !cursor.success) notFound();
  const [aa, enabled, client, user] = await Promise.all([
    aaEnabled(), sessionLocationsEnabled(), createAuthClient(), getSessionUser(),
  ]);
  if (!aa || !enabled || !client) notFound();
  if (!user) redirect("/login?next=%2Fgames%2Ftemplates");
  const result = await client.rpc("sportmap_my_session_templates", {
    target_country: discoveryCountryCode(), before_id: cursor?.data ?? null,
  });
  const rows = result.error ? null : templateRows.parse(result.data);
  const visible = rows?.slice(0, 20) ?? [];
  const next = rows && rows.length > 20 ? visible.at(-1)?.id : null;
  return <PageContainer>
    <PageHeader title={copy.library} action={<Link prefetch={false} href="/games/new" className="filter-button">{copy.another}</Link>} />
    {rows === null ? <p role="alert" className="mt-4">{copy.error}</p>
      : !rows.length ? <p className="mt-4 text-sm">{copy.empty}</p>
      : <ul className="mt-4 grid gap-3">{visible.map(row => <li key={row.id} className="rounded-xl border border-slate-200 bg-white p-4">
        <h2 className="font-semibold wrap-anywhere">{row.title}</h2>
        <p className="text-sm text-slate-600">{sportDomain(row.sport)?.label}</p>
        <div className="mt-2 flex flex-wrap items-start gap-2">
          <Link prefetch={false} className="filter-button" href={"/games/new?template=" + row.id}>{copy.use}</Link>
          <SessionTemplateForm id={row.id} operation="remove" />
        </div>
      </li>)}</ul>}
    {next && <Link prefetch={false} className="sm-action-link mt-2" href={"/games/templates?before=" + next}>{copy.next}</Link>}
  </PageContainer>;
}
