import { participationVi } from "@/i18n/participation-vi";

export function GameDescription({ text }: { text: string }) {
  if (!text) return null;

  return (
    <section className="mt-5 border-t border-slate-200 pt-4">
      <h2 className="text-sm font-bold text-slate-950">{participationVi.create.description}</h2>
      <p className="mt-2 text-sm leading-relaxed break-words whitespace-pre-wrap text-slate-700">{text}</p>
    </section>
  );
}
