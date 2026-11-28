import { skillLevelsVi as copy } from "@/i18n/skill-levels-vi";
export function SkillGuide({sportId}: {sportId: string}) {
  return <details className="text-xs leading-relaxed text-slate-600">
    <summary className="cursor-pointer font-semibold">{copy.heading}</summary>
    <p className="mt-2">{copy.help}</p>
    <ul className="mt-2 grid gap-1">{Object.entries(copy.bands).map(([id,text])=><li key={id}>{text}</li>)}</ul>
    <p className="mt-2">{copy.sports[sportId]}</p>
  </details>;
}
