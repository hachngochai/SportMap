import { basketballV5Vi as copy } from "@/i18n/basketball-v5-vi";
import { courtFieldsVi } from "@/i18n/court-fields-vi";
import type { BasketballPlan } from "./plan";

export function BasketballParticipation({ plan }: { plan: BasketballPlan }) {
  return <p className="mt-3 text-sm">
    <strong>{copy.programs[plan.program]}</strong> · {copy.intensity} {copy.intensities[plan.intensity].toLocaleLowerCase("vi")}
    {plan.newcomers && " · " + copy.newcomers}
  </p>;
}

export function BasketballDetails({ plan }: { plan: BasketballPlan }) {
  const courts = plan.courts.filter(Boolean);
  const round = plan.round;
  return <section className="mt-4 grid gap-2 border-t border-slate-200 pt-3 text-sm">
    <h2 className="font-bold">{copy.setup}</h2>
    <p>{copy.courts[plan.court]} · {courtFieldsVi.courtSummary(plan.courts.length)} · {copy.hoopsCount(plan.hoops)}</p>
    {courts.length>0&&<p>{courts.join(" · ")}</p>}
    <p>{copy.accessOptions[plan.access]}{plan.environment!=="unknown"&&" · "+copy.environments[plan.environment]}{plan.lights!=="unknown"&&" · "+copy.lightOptions[plan.lights]}</p>
    {plan.ballProvider!=="unknown"&&<p>{copy.ballProvider} · {copy.ballProviders[plan.ballProvider]}{plan.ballSize!=="any"&&" · "+copy.ballSizes[plan.ballSize]}</p>}
    {plan.preferences.length>0&&<p>{copy.preferences} · {plan.preferences.map(role=>copy.positions[role]).join(", ")}</p>}
    {round&&plan.rotation&&<div className="rounded-lg bg-slate-50 p-2">
      <h3 className="font-semibold">{copy.roundRules}</h3>
      <p>{copy.rotations[plan.rotation]} · {round.kind==="host"?copy.endings.host:copy.roundTarget(round.kind,round.value)}</p>
    </div>}
  </section>;
}
