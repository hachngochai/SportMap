import Link from "next/link";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { PageBackButton } from "@/app/page-back-button";
import { sessionLocationsEnabled } from "@/config/session-locations";
import { coreFeaturesEnabled } from "@/config/features";
import { aaEnabled } from "@/config/aa";
import { getDatabase } from "@/db/client";
import { coverageVi as copy } from "@/i18n/coverage-vi";
import { vi } from "@/i18n/vi";
import { discoveryCountryCode } from "@/modules/map/country-config";
import { coverageQuery } from "@/modules/map/coverage-query";
import { coverageSchema, type Coverage } from "@/modules/map/coverage";
import { PageContainer, PageHeader } from "@/modules/ui/page";
import { creationAreaPath } from "@/modules/games/creation-area";

function Counts({ venues, sourced, sessions }: Pick<Coverage["provinces"][number], "venues" | "sourced" | "sessions">) {
  const values = [[copy.venue, venues], [copy.verifiedSources, sourced], [copy.sessions, sessions]] as const;
  return <dl className="grid grid-cols-3 gap-2 text-sm">
    {values.map(([label, count]) => <div className="grid items-start gap-1" key={label}>
      <dt className="text-slate-700">{label}</dt><dd className="font-semibold tabular-nums">{count}</dd>
    </div>)}
  </dl>;
}

export default async function CoveragePage({ searchParams }: { searchParams: Promise<{ sport?: string; province?: string }> }) {
  await connection();
  if (!await sessionLocationsEnabled()) notFound();
  const [query, rows, offersIntents, canPrefillCreation] = await Promise.all([
    searchParams,
    getDatabase().execute<{ coverage: unknown }>(coverageQuery(discoveryCountryCode())),
    coreFeaturesEnabled(),
    aaEnabled(),
  ]);
  const coverage = coverageSchema.parse(rows[0]?.coverage);
  const selected = coverage.sports.find(sport => sport.id === query.sport);
  const selectedProvince = coverage.provinces.find(province => province.id === query.province);
  const shownProvinces = selectedProvince ? [selectedProvince] : coverage.provinces;
  const labels = new Map(coverage.sports.map(sport => [sport.id, sport.label]));
  const { administrative } = coverage;
  const city = selectedProvince?.cityId ?? undefined;
  const createHref = canPrefillCreation ? creationAreaPath({ sport: selected?.id, city }) : "/games/new";
  const intentFilters = new URLSearchParams({ purpose: "session" });
  if (city) intentFilters.set("city", city);
  if (selected) intentFilters.set("sport", selected.id);
  return <PageContainer>
    <PageBackButton href="/" label={vi.section} />
    <PageHeader title={copy.title} description={copy.intro} />
    <div className="mt-4 grid max-w-3xl gap-4">
      <section aria-label={copy.title} className="grid gap-3">
        <form method="get" className="grid items-end gap-2 sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto]">
          <label htmlFor="coverage-province" className="grid gap-1 text-sm font-semibold">{copy.province}
            <select id="coverage-province" name="province" defaultValue={selectedProvince?.id ?? ""} className="min-h-11 w-full min-w-0 rounded-lg border border-slate-300 bg-white p-2">
              <option value="">{copy.allProvinces}</option>
              {coverage.provinces.map(province => <option value={province.id} key={province.id}>{province.label}</option>)}
            </select>
          </label>
          <label htmlFor="coverage-sport" className="grid gap-1 text-sm font-semibold">{copy.sport}
            <select id="coverage-sport" name="sport" defaultValue={selected?.id ?? ""} className="min-h-11 w-full min-w-0 rounded-lg border border-slate-300 bg-white p-2">
              <option value="">{copy.allSports}</option>
              {coverage.sports.map(sport => <option value={sport.id} key={sport.id}>{sport.label}</option>)}
            </select>
          </label>
          <button type="submit" className="filter-button min-h-11 justify-self-start">{copy.filter}</button>
        </form>
        <p className="text-sm text-slate-700">{copy.countHelp}</p>
        {(coverage.unassignedVenues > 0 || coverage.unassignedSessions > 0) && <p className="text-sm text-slate-700">
          {copy.unassigned(coverage.unassignedVenues, coverage.unassignedSessions)}
        </p>}
        {coverage.provinces.length === 0 && <p role="status">{copy.noRegions}</p>}
        {shownProvinces.map(province => {
          const selectedCounts = selected ? province.sports.find(sport => sport.id === selected.id) : undefined;
          return <details key={province.id} open={!!selectedProvince || undefined} className="min-w-0 rounded-xl border border-slate-200 bg-white px-4">
            <summary className="min-h-11 cursor-pointer py-3 font-semibold">{province.label}
              <span className="ml-2 text-sm font-normal text-slate-700">{selectedCounts?.venues ?? province.venues} · {copy.venue.toLowerCase()}</span>
            </summary>
            <div className="grid gap-3 border-t border-slate-200 py-3">
              <Counts {...(selectedCounts ?? province)} />
              {(selectedCounts ?? province).venues === 0 && <p className="text-sm text-slate-700">{copy.noData}</p>}
              {!selectedProvince && !selected && <Link prefetch={false} className="sm-action-link min-h-11 justify-self-start"
                href={"/catalog-coverage?province=" + encodeURIComponent(province.id)}>{copy.bySport}</Link>}
              {selectedProvince && !selected && <ul className="grid gap-2 sm:grid-cols-2">
                {province.sports.map(sport => <li key={sport.id} className="min-w-0 rounded-lg bg-slate-50 p-3">
                  <h3 className="mb-2 text-sm font-semibold">{labels.get(sport.id)}</h3>
                  <Counts {...sport} />
                </li>)}
              </ul>}
            </div>
          </details>;
        })}
      </section>
      <div className="flex flex-wrap gap-2">
        <Link prefetch={false} className="primary-button min-h-11" href={createHref}>{copy.create}</Link>
        {offersIntents && <Link prefetch={false} className="filter-button min-h-11" href={"/intents?" + intentFilters}>{copy.invite}</Link>}
        <Link prefetch={false} className="filter-button min-h-11" href="/venues/propose">{copy.propose}</Link>
      </div>
      <details className="rounded-xl border border-slate-200 bg-white px-4">
        <summary className="min-h-11 cursor-pointer py-3 font-semibold">{copy.administrative}</summary>
        <div className="grid gap-2 border-t border-slate-200 py-3">
          <ul className="flex flex-wrap gap-x-4 gap-y-1 text-sm">
            <li>{copy.provinceCount(administrative.provinces)}</li>
            <li>{copy.communeCount(administrative.communes)}</li>
            {administrative.familiar > 0 && <li>{copy.familiarCount(administrative.familiar)}</li>}
          </ul>
          {administrative.versions.length > 0 && <p className="wrap-anywhere text-sm text-slate-700">
            {copy.version} · {administrative.versions.join(", ")}
          </p>}
        </div>
      </details>
    </div>
  </PageContainer>;
}
