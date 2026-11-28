import { billiardsV5Vi as copy } from "@/i18n/billiards-v5-vi";
import type { BilliardsHandicap, BilliardsPlan } from "./plan";

export function BilliardsHandicapTerms({ handicap }: { handicap: BilliardsHandicap }) {
  return <div className="grid gap-1 rounded-lg bg-slate-50 p-3 text-sm">
    <p className="font-semibold">{copy.handicapValue(handicap.unit, handicap.amount, copy.receivers[handicap.receiver])}</p>
    <p>{copy.handicapHelp}</p>
  </div>;
}

export function BilliardsPreparation({ plan: { guide, cue } }: { plan: BilliardsPlan }) {
  if (!guide && cue === "unknown") return null;
  return <div className="mt-3 grid gap-1 text-sm">
    {guide && <p className="font-semibold">{copy.guideAvailable}</p>}
    {cue !== "unknown" && <p>{copy.cues[cue]}</p>}
  </div>;
}

export function BilliardsDetails({ plan }: { plan: BilliardsPlan }) {
  const tables = plan.tables.filter(Boolean);
  return <section className="mt-4 grid gap-2 border-t border-slate-200 pt-3 text-sm">
    <h2 className="font-bold">{copy.setup}</h2>
    <p>{copy.formats[plan.discipline]} · {copy.tables(plan.tables.length)}{tables.length > 0 && " · " + tables.join(" · ")}</p>
    <p>{plan.target === null ? copy.byTime : copy.targetValue[plan.discipline](plan.target)}
      {plan.discipline === "pool" && plan.breaks && " · " + copy.breaks[plan.breaks]}
      {plan.discipline === "carom" && plan.innings !== null && " · " + copy.inningsValue(plan.innings)}
    </p>
    {plan.costBasis !== "unknown" && <p>{copy.costBases[plan.costBasis]}</p>}
    {plan.tableNote && <p className="wrap-anywhere whitespace-pre-wrap">{plan.tableNote}</p>}
    {plan.handicap && <BilliardsHandicapTerms handicap={plan.handicap} />}
  </section>;
}
