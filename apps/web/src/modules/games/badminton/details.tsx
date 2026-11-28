import { badmintonVi as copy } from "@/i18n/badminton-vi";
import type { BadmintonPlan } from "./plan";

export function BadmintonParticipation({ plan: { hostGuides, shuttleFee } }: { plan: BadmintonPlan }) {
  if (!hostGuides && shuttleFee === "unknown") return null;
  return <div className="mt-2 grid gap-1 text-sm">
    {hostGuides && <p className="font-semibold">{copy.guideSummary}</p>}
    {shuttleFee !== "unknown" && <p>{copy.shuttleFees[shuttleFee]}</p>}
  </div>;
}

export function BadmintonDetails({ plan }: { plan: BadmintonPlan }) {
  const assigned = plan.courts.filter(Boolean);
  return <section className="mt-4 border-t border-slate-200 pt-3">
    <h2 className="font-bold">{copy.setup}</h2>
    <dl className="mt-2 grid gap-2 text-sm">
      <div><dt className="font-semibold">{copy.courtCount}</dt><dd>{plan.courts.length}{assigned.length > 0 && " · " + assigned.join(" · ")}</dd></div>
      <div><dt className="font-semibold">{copy.partners}</dt><dd>{copy.modes[plan.mode]}{plan.event !== "open" && " · " + copy.events[plan.event]}</dd></div>
      <div><dt className="font-semibold">{copy.score}</dt><dd>{copy.scores[plan.score]}</dd></div>
    </dl>
    <ul className="mt-2 space-y-1 text-sm">
      {plan.partialAttendance && <li>{copy.partial}</li>}
      {plan.loanRackets && <li>{copy.loan}</li>}
      {plan.shuttle !== "unspecified" && <li>{copy.shuttles[plan.shuttle]}</li>}
      {plan.shuttleProvider !== "unspecified" && <li>{copy.suppliers[plan.shuttleProvider]}</li>}
    </ul>
  </section>;
}
