import { cyclingV5Vi as copy } from "@/i18n/cycling-v5-vi";
import { formatGameTime } from "@/i18n/game-time";
import { OutdoorRouteDetails } from "../outdoor-route-details";
import type { CyclingPlan } from "./plan";
import { cyclingSummary, rideRangeText } from "./summary";

export function CyclingPreparation({ plan: { firstGroupRide, rental } }: { plan: CyclingPlan }) {
  if (!firstGroupRide && !rental) return null;
  return <div className="mt-3 grid gap-2 text-sm">
    {firstGroupRide && <p><strong>{copy.beginner}.</strong> {copy.beginnerHelp}</p>}
    {rental && <div>
      <a className="sm-action-link" href={rental.link} target="_blank" rel="noopener noreferrer">{rental.name}</a>
      <p>{[copy.rentalIntro, rental.advance].filter(Boolean).join(" ")}</p>
    </div>}
  </div>;
}

export function CyclingDetails({ plan, startsAt, timeZone, showOverview = true }: {
  plan: CyclingPlan; startsAt: string; timeZone: string; showOverview?: boolean;
}) {
  const afterDeparture = (minutes: number) => new Date(Date.parse(startsAt) + minutes * 60_000).toISOString();
  const expectedReturn = afterDeparture(plan.expectedMinutes);
  const waypoint = plan.waypoint && { ...plan.waypoint, at: afterDeparture(plan.waypoint.afterStartMinutes) };
  return <div className="mt-4 grid gap-4">
    <section className="grid gap-2 border-t border-slate-200 pt-3 text-sm">
      <h2 className="font-bold">{copy.heading}</h2>
      {showOverview && <p className="font-semibold">{cyclingSummary(plan)}</p>}
      <p>{copy.returnTime} · <time dateTime={expectedReturn}>{formatGameTime(expectedReturn, timeZone)}</time></p>
      <p>{copy.bike} · {plan.bikes.map(bike => copy.bikes[bike]).join(", ")}</p>
      <p>{copy.electrical[plan.electric]}</p>
      {plan.elevation && <p>{copy.elevationValue(plan.elevation.meters)} · {plan.elevation.source}</p>}
      {plan.speed?.kind === "groups" && <>
        <p className="font-semibold">{copy.speedBases[plan.speed.basis]}</p>
        <ul className="grid gap-2 sm:grid-cols-2">{plan.speed.groups.map(group => <li key={group.id} className="rounded-lg bg-slate-50 p-3">
          <p className="font-semibold">{group.label} · {rideRangeText(group.range)}</p>
          {group.distanceMeters !== null && <p>{copy.mileage(group.distanceMeters)}</p>}
          {group.lead && <p>{copy.groupLead.replace(" (tùy chọn)", "")} · {group.lead}</p>}
        </li>)}</ul>
      </>}
    </section>
    <OutdoorRouteDetails route={plan.route} />
    {(waypoint || plan.rest || plan.returnTrip) && <div className="grid gap-2 text-sm">
      {plan.returnTrip && <p><strong>{copy.returnTrip}</strong> · {plan.returnTrip}</p>}
      {plan.rest && <p>{copy.rest} · {plan.rest}</p>}
      {waypoint && <div>
        <h3 className="font-semibold">{copy.arrival}</h3>
        <p>{waypoint.label} · <time dateTime={waypoint.at}>{formatGameTime(waypoint.at, timeZone)}</time></p>
        <p className="text-slate-600">{copy.arrivalHelp}</p>
      </div>}
    </div>}
    <section className="grid gap-2 border-t border-slate-200 pt-3 text-sm">
      <h2 className="font-bold">{copy.logistics}</h2>
      {plan.gear.length > 0 && <p>{copy.gear} · {plan.gear.map(item => copy.gearItems[item]).join(", ")}</p>}
      <p>{copy.supports[plan.support]}</p>
      {plan.feeIncludes && <p>{copy.feeIncludes} · {plan.feeIncludes}</p>}
    </section>
  </div>;
}
