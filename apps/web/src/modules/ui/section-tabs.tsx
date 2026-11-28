"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { TabBar } from "./tab-bar";
import { usePathname } from "next/navigation";
import { sectionSelections } from "@/app/tab-scroll-memory";

export function SectionTabs({ label, panels, initial }: {
  label: string; panels: { id: string; label: string; badge?: number; icon?: ReactNode; content: ReactNode }[]; initial?: string;
}) {
  const [active, setActive] = useState(initial ?? panels[0].id);
  const pathname = usePathname();
  const container = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const fromHash = () => {
      let id: string;
      try { id = decodeURIComponent(window.location.hash.slice(1)); } catch { return; }
      const target = id ? document.getElementById(id) : null;
      const panel = target?.closest<HTMLElement>("[data-section-panel]");
      if (!panel || !container.current?.contains(panel)) {
        const saved = initial ?? sectionSelections.get(pathname);
        if (saved && panels.some(item => item.id === saved)) setActive(saved);
        return;
      }
      setActive(panel.dataset.sectionPanel!);
      sectionSelections.set(pathname, panel.dataset.sectionPanel!);
      window.requestAnimationFrame(() => target?.scrollIntoView({ block: "start" }));
    };
    fromHash(); window.addEventListener("hashchange", fromHash);
    return () => window.removeEventListener("hashchange", fromHash);
  }, [pathname, initial]);
  return <div ref={container} className="mt-5">
    <TabBar tabs label={label} items={panels} value={active} onChange={id => {
      setActive(id);
      sectionSelections.set(pathname, id);
      if (window.location.hash && window.location.pathname === pathname) {
        window.history.replaceState(window.history.state, "", window.location.pathname + window.location.search);
      }
    }} />
    {panels.map(panel => <section key={panel.id} id={panel.id} data-section-panel={panel.id}
      role="tabpanel" aria-labelledby={"tab-" + panel.id} hidden={active !== panel.id} className="section-panel">
      {panel.content}
    </section>)}
  </div>;
}
