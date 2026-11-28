import { courtFieldsVi } from "@/i18n/court-fields-vi";
import { tennisV5Vi as copy } from "@/i18n/tennis-v5-vi";
import { assessmentFacts, type SportAssessment } from "../sport-domain";
import type { TennisPlan } from "./plan";
import type { TennisCourtEvidence } from "./venue-evidence";

export function TennisEntrySummary({ plan, assessment }: { plan: TennisPlan; assessment?: SportAssessment | null }) {
  const [, level] = assessment ? assessmentFacts(assessment, true) : [];
  return <div className="mt-3 grid gap-1 text-sm">
    <p className="font-semibold">{copy.programs[plan.program]} · {copy.modes[plan.mode]}</p>
    {level && <p>{level}</p>}
  </div>;
}

export function TennisDetails({ plan, evidence, showFeeParts }: {
  plan: TennisPlan;
  evidence: TennisCourtEvidence;
  showFeeParts: boolean;
}) {
  const names = plan.courts.filter(Boolean);
  const score = plan.scoring;
  const conditions = [
    plan.shelter !== "unknown" ? copy.shelters[plan.shelter] : null,
    plan.lights !== "unknown" ? copy.lightOptions[plan.lights] : null,
  ].filter(Boolean);
  return <section className="mt-4 grid gap-2 border-t border-slate-200 pt-3 text-sm">
    <h2 className="font-bold">{copy.setup}</h2>
    <p>{copy.programs[plan.program]} · {copy.modes[plan.mode]} · {courtFieldsVi.courtSummary(plan.courts.length)}</p>
    {names.length > 0 && <p>{names.join(" · ")}</p>}
    {conditions.length>0&&<p>{conditions.join(" · ")}</p>}
    {evidence.length ? <ul className="grid gap-2">
      {evidence.map(court => <li key={court.label} className="rounded-lg bg-slate-50 p-2">
        <p className="font-semibold">{court.label ? court.label + " · " : ""}{copy.surfaces[court.surface]}</p>
        <p className="text-xs text-slate-600">{copy.factsDate(court.verifiedOn)}</p>
        <a href={court.source} target="_blank" rel="noopener noreferrer" className="sm-action-link">{copy.venueEvidence}</a>
      </li>)}
      {evidence.length<plan.courts.length&&<li>{copy.surfaceUnknown}</li>}
    </ul> : <p className="text-slate-600">{copy.surfaceUnknown}</p>}
    {plan.balls !== "unspecified" && <p>{copy.balls} · {copy.ballOptions[plan.balls]}</p>}
    {showFeeParts && plan.feeParts.length > 0 && <p>{copy.feeSummary(plan.feeParts.map(part => copy.fees[part]).join(", "))}</p>}
    {plan.clubDescription && <div className="rounded-lg bg-slate-50 p-2">
      <p className="font-semibold">{copy.clubDetail}</p>
      <p>{plan.clubDescription.source} · {plan.clubDescription.version} · {plan.clubDescription.label}</p>
    </div>}
    {score && <div className="rounded-lg bg-slate-50 p-2">
      <h3 className="font-semibold">{copy.scoring}</h3>
      <p>{copy.sets} {score.maxSets} · {copy.deuceRules[score.deuce]} · {copy.sixAll[score.atSixAll]}</p>
      {score.maxSets > 1 && <p>{copy.final} · {copy.finals[score.finalSet]}</p>}
    </div>}
  </section>;
}
