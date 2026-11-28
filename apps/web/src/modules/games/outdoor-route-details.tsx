import { outdoorRouteVi as copy } from "@/i18n/outdoor-route-vi";
import type { OutdoorRoute } from "./outdoor-route";

export function OutdoorStartTimes({ route, startsAt, timeZone }: { route: OutdoorRoute; startsAt: string; timeZone: string }) {
  const date = new Intl.DateTimeFormat("vi-VN", { dateStyle: "long", timeStyle: "short", timeZone });
  const departure = new Date(startsAt), gathering = new Date(departure.getTime() - route.gatherBefore * 60_000);
  return <div className="grid gap-1">
    {route.gatherBefore > 0 && <p>{copy.gatheringTime} · <time dateTime={gathering.toISOString()}>{date.format(gathering)}</time></p>}
    <p className="font-semibold">{copy.departure} · <time dateTime={departure.toISOString()}>{date.format(departure)}</time></p>
  </div>;
}

export function OutdoorRouteDetails({ route }: { route: OutdoorRoute }) {
  return <section className="grid gap-2 border-t border-slate-200 pt-3 text-sm">
    <h2 className="font-bold">{copy.route}</h2>
    <p>{copy.shapes[route.shape]} · {route.finish || copy.finishAtStart}</p>
    {route.turnaround && <p>{copy.turnaround} · {route.turnaround}</p>}
    {route.landmark && <p className="wrap-anywhere">{route.landmark}</p>}
    {route.link && <a className="sm-action-link justify-self-start" href={route.link} target="_blank" rel="noopener noreferrer">{copy.routeLink}</a>}
    <p>{copy.regroups[route.regroup]}{route.regroupAt ? " · " + route.regroupAt : ""}</p>
    {(route.leader || route.sweep || route.returnEarly) && <dl className="grid gap-1">
      {route.leader && <div><dt className="inline font-semibold">{copy.leader} · </dt><dd className="inline">{route.leader}</dd></div>}
      {route.sweep && <div><dt className="inline font-semibold">{copy.sweep} · </dt><dd className="inline">{route.sweep}</dd></div>}
      {route.returnEarly && <div><dt className="inline font-semibold">{copy.returnEarly} · </dt><dd className="inline">{route.returnEarly}</dd></div>}
    </dl>}
  </section>;
}
