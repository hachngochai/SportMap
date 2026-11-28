import { swimmingV5Vi as copy } from "@/i18n/swimming-v5-vi";
import type { PoolDepth } from "./venue-evidence";
import type { PoolStroke, SwimmingPoolPlan } from "./plan";
import { swimPaceText, swimmingSummary } from "./summary";

const decimal = new Intl.NumberFormat("vi-VN", { maximumFractionDigits: 2 });

export function SwimmingDetails({ plan, stroke, depth, showOverview = true }: {
  plan: SwimmingPoolPlan; stroke?: PoolStroke; depth?: PoolDepth | null; showOverview?: boolean;
}) {
  return <div className="mt-4 grid gap-4">
    <section className="grid gap-2 border-t border-slate-200 pt-3 text-sm">
      <h2 className="font-bold">{copy.heading}</h2>
      {showOverview && <p className="font-semibold">{swimmingSummary(plan, stroke)}</p>}
      {plan.environment !== "unknown" && <p>{copy.environments[plan.environment]}</p>}
      {plan.poolHours && <p>{copy.hours} · {plan.poolHours}</p>}
      {depth && <p>
        <a href={depth.source} target="_blank" rel="noopener noreferrer" className="sm-action-link font-semibold">{copy.depth}</a>
        {" · " + decimal.format(depth.minimumCm / 100)}
        {depth.maximumCm !== depth.minimumCm && "–" + decimal.format(depth.maximumCm / 100)}
        {" m · "}<time dateTime={depth.verifiedOn}>{depth.verifiedOn.split("-").reverse().join("/")}</time>
      </p>}
      <p>{copy.accesses[plan.access.kind]}{plan.access.kind === "host-reserved" && " · " + plan.access.lanes.join(", ")}</p>
      <p className="text-slate-600">{copy.groupCapacity}</p>
      {showOverview && plan.minimumContinuousMeters !== null && <p>{copy.minimumValue(plan.minimumContinuousMeters)}</p>}
      {plan.sets && <div><h3 className="font-semibold">{copy.sets}</h3><p className="whitespace-pre-wrap">{plan.sets}</p></div>}
      {plan.rest && <p>{copy.rest} · {plan.rest}</p>}
      {plan.groups.length > 0 && <ul className="grid gap-2 sm:grid-cols-2">
        {plan.groups.map(group => <li key={group.id} className="rounded-lg bg-slate-50 p-3">
          <p className="font-semibold">{group.label}{group.pace && " · " + swimPaceText(group.pace)}</p>
          {group.quota !== null && <p>{copy.quotaValue(group.quota)}</p>}
        </li>)}
      </ul>}
    </section>
    <section className="grid gap-1 border-t border-slate-200 pt-3 text-sm">
      <h2 className="font-bold">{copy.ticket}</h2>
      <p>{copy.tickets[plan.ticket]}</p>
      {plan.monthlyFee && <p>{copy.passFee} · {plan.monthlyFee.kind === "none" ? copy.passFees.none : copy.passValue(plan.monthlyFee.minor)}</p>}
    </section>
  </div>;
}
