"use client";

import { useEffect, useState } from "react";
import { Map } from "lucide-react";
import { uxV3Vi } from "@/i18n/ux-v3-vi";

export function MapLauncher({ open, blocked = false, onOpen }: {
  open: boolean;
  blocked?: boolean;
  onOpen: (button: HTMLButtonElement) => void;
}) {
  const [keyboard, setKeyboard] = useState(false);
  useEffect(() => {
    const viewport = window.visualViewport;
    const resize = (event?: Event) => {
      const focus = event?.type === "focusout" && event instanceof FocusEvent ? event.relatedTarget : document.activeElement;
      const typing = focus instanceof HTMLElement && focus.matches("textarea,[contenteditable=true],input:not([type=checkbox],[type=radio],[type=button],[type=range])");
      setKeyboard((!!typing && matchMedia("(pointer:coarse)").matches) || (!!viewport && window.innerHeight - viewport.height > 140));
    };
    viewport?.addEventListener("resize", resize);
    document.addEventListener("focusin", resize);
    document.addEventListener("focusout", resize);
    resize();
    return () => {
      viewport?.removeEventListener("resize", resize);
      document.removeEventListener("focusin", resize);
      document.removeEventListener("focusout", resize);
    };
  }, []);

  return <button type="button" className="sm-btn-primary map-entry sm-map-fab" data-floating="true"
      data-obscured={open || blocked || keyboard} aria-expanded={open} onClick={event => onOpen(event.currentTarget)}>
      <Map size={18} aria-hidden="true" />{uxV3Vi.floatingMap}
    </button>;
}
