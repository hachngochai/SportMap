import { courtFieldsVi } from "@/i18n/court-fields-vi";
import { pickleballV5Vi as copy } from "@/i18n/pickleball-v5-vi";
import { formatDupr, type PickleballPlan } from "./plan";

export function PickleballDetails({ plan }: { plan: PickleballPlan }) {
  const courts = plan.courts.filter(Boolean);
  return <section className="mt-4 grid gap-2 border-t border-slate-200 pt-3 text-sm">
    <h2 className="font-bold">{copy.setup}</h2>
    <p>{copy.modes[plan.mode]} · {courtFieldsVi.courtSummary(plan.courts.length)}{courts.length>0&&" · "+courts.join(" · ")}</p>
    {plan.cover!=="unknown" && <p>{copy.covers[plan.cover]}</p>}
    <p>{plan.acceptsNr ? copy.nrYes : copy.nrNo}{plan.partial&&" · "+copy.partial}</p>
    <p>{copy.equipmentOptions[plan.equipment]} · {copy.scores[plan.scoring]} · {copy.endRules[plan.changeEnds]}</p>
    {plan.teamRule && <div className="grid gap-1 rounded-lg bg-slate-50 p-3">
      <h3 className="font-semibold">{copy.teamRule} · {copy.ratingTypes[plan.ratingType]}</h3>
      <p>{copy.individualRange(formatDupr(plan.teamRule.minimum),formatDupr(plan.teamRule.maximum))}</p>
      <p>{copy.measures[plan.teamRule.teamMeasure]} ≤ {formatDupr(plan.teamRule.teamMaximum)}</p>
      <p>{copy.teamRuleHint}</p>
    </div>}
  </section>;
}
