import { ChevronDown } from "lucide-react";
import type { ReactNode } from "react";

export function AccordionCard({ title, icon, summary, children, className = "", id, open }: {
  title: string;
  icon?: ReactNode;
  summary?: ReactNode;
  children: ReactNode;
  className?: string;
  id?: string;
  open?: boolean;
}) {
  return <details id={id} className={"sm-accordion " + className} open={open || undefined}>
    <summary>
      {icon}
      <span className="min-w-0 flex-1">{title}</span>
      {summary && <span className="sm-accordion-value">{summary}</span>}
      <ChevronDown size={18} aria-hidden="true" className="sm-accordion-chevron" />
    </summary>
    <div className="sm-accordion-content">{children}</div>
  </details>;
}
