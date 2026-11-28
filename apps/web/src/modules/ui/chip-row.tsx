import type { ReactNode } from "react";
export function ChipRow({ items, label }: { items: ReactNode[]; label?: string }) {
  return <div className="chip-row" aria-label={label}>
    {items.filter(Boolean).map((item, index) => <span key={index} className="chip">{item}</span>)}
  </div>;
}
