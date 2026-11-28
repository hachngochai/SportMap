"use client";

import type { CSSProperties, ReactNode } from "react";

export type TabItem = { id: string; label: string; badge?: number; icon?: ReactNode };
export function TabBar({ label, items, value, onChange, tabs = false,className="" }: {
  label: string; items: TabItem[]; value: string; onChange: (id: string) => void; tabs?: boolean;className?:string;
}) {
  const selected = Math.max(0, items.findIndex(item => item.id === value));
  return <div className={"tab-bar sm-segments "+className} role={tabs ? "tablist" : "group"} aria-label={label}
    style={{"--sm-segment-count":items.length,"--sm-segment-active":selected} as CSSProperties}
    onKeyDown={event => {
      if (!tabs || !["ArrowLeft", "ArrowRight", "Home", "End"].includes(event.key)) return;
      event.preventDefault();
      const current = items.findIndex(item => item.id === value);
      const index = event.key === "Home" ? 0 : event.key === "End" ? items.length - 1
        : (current + (event.key === "ArrowRight" ? 1 : -1) + items.length) % items.length;
      onChange(items[index].id);
      (event.currentTarget.children[index] as HTMLButtonElement).focus();
    }}>
    {items.map(item => <button key={item.id} type="button" id={tabs ? "tab-" + item.id : undefined}
      role={tabs ? "tab" : undefined} aria-selected={tabs ? value === item.id : undefined}
      aria-pressed={!tabs ? value === item.id : undefined} aria-controls={tabs ? item.id : undefined}
      tabIndex={tabs && value !== item.id ? -1 : undefined} onClick={() => onChange(item.id)}>
      <span className="inline-flex items-center justify-center gap-1.5">{item.icon}<span>{item.label}</span></span>{item.badge !== undefined && item.badge > 0 && <span className="tab-badge">{item.badge}</span>}
    </button>)}
    <span aria-hidden="true" className="sm-segment-indicator" />
  </div>;
}
