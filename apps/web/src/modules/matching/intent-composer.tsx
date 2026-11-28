"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { Plus } from "lucide-react";
import { coreVi } from "@/i18n/core-vi";
import { FilterDialog } from "@/modules/ui/filter-dialog";

export function IntentComposer({ children }: { children: ReactNode }) {
  const [open,setOpen] = useState(false);
  const trigger = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    const fromHash = () => { if (location.hash === "#post-intent") setOpen(true); };
    fromHash();
    window.addEventListener("hashchange",fromHash);
    return () => window.removeEventListener("hashchange",fromHash);
  }, []);
  return <div id="post-intent">
    <button type="button" className="sm-btn-primary" ref={trigger} aria-haspopup="dialog" aria-expanded={open}
      onClick={() => setOpen(true)}>
      <Plus size={18} aria-hidden="true"/>{coreVi.createIntent}
    </button>
    <FilterDialog open={open} title={coreVi.createIntent} className="sm-mobile-sheet" hideApply canApply={false}
      returnFocus={trigger.current} onCancel={() => setOpen(false)} onApply={()=>{}}>{children}</FilterDialog>
  </div>;
}
