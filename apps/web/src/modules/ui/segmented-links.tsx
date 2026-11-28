import Link from "next/link";
import type { CSSProperties, ReactNode } from "react";

export function SegmentedLinks({ label, items, active }: {
  label: string;
  items: readonly { href: string; label: string; icon?: ReactNode }[];
  active: string;
}) {
  const index = Math.max(0, items.findIndex(item => item.href === active));
  return <nav aria-label={label} className="tab-bar sm-segments"
    style={{"--sm-segment-count":items.length,"--sm-segment-active":index} as CSSProperties}>
    {items.map(({href,label,icon}) => <Link key={href} href={href} prefetch={false}
      aria-current={href === active ? "page" : undefined}>
      <span className="inline-flex items-center justify-center gap-1.5">{icon}<span>{label}</span></span>
    </Link>)}
    <span aria-hidden="true" className="sm-segment-indicator" />
  </nav>;
}
