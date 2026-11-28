import type { ReactNode } from "react";
import {IntentLink} from "./intent-link";
export function ListCard({ title, href, warm = true, children, footer, as = "article", selected = false, id, venueId, className = "", eyebrow, media }: {
  title: ReactNode; href?: string; warm?: boolean; children?: ReactNode; footer?: ReactNode; as?: "article" | "li";
  selected?: boolean; id?: string; venueId?: string; className?: string;
  eyebrow?: ReactNode;
  media?: ReactNode;
}) {
  const Element = as;
  return <Element id={id} tabIndex={id ? -1 : undefined} data-venue-id={venueId}
    className={`list-card ${selected ? "is-selected" : ""} ${className}`}>
    {media}
    {eyebrow && <div className="card-eyebrow">{eyebrow}</div>}
    <h3>{href ? <IntentLink warm={warm} feedback className="card-link" href={href}>{title}</IntentLink> : title}</h3>
    {children}
    {footer && <div className="card-actions">{footer}</div>}
  </Element>;
}
