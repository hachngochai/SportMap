"use client";

import { useLayoutEffect, useRef } from "react";
import {productVi} from "@/i18n/product-vi";

type FieldValue = string | { name: string; size: number; modified: number } | null;
const initialValues = new WeakMap<HTMLFormElement, [string, FieldValue][]>();

function values(form: HTMLFormElement): [string, FieldValue][] {
  return [...new FormData(form)].filter(([name]) => !name.startsWith("$ACTION_")).map(([name, value]) => [
    name, typeof value === "string" ? value : value.name ? {
      name: value.name, size: value.size, modified: value.lastModified,
    } : null,
  ]);
}

export function hasUnsavedChanges(form: HTMLElement | null, changedControlName?: string) {
  if (!(form instanceof HTMLFormElement)) return false;
  const initial = initialValues.get(form);
  if (!initial) return false;
  const otherFields = ([name]: [string, FieldValue]) => name !== changedControlName;
  return JSON.stringify(initial.filter(otherFields)) !== JSON.stringify(values(form).filter(otherFields));
}

export function UnsavedFormGuard() {
  const marker = useRef<HTMLSpanElement>(null);
  const baseline = useRef<ReturnType<typeof values> | null>(null);

  useLayoutEffect(() => {
    const form = marker.current?.closest("form");
    if (!form) return;
    // Suspense can disconnect and reconnect the same form while a sport loads.
    if (!baseline.current) {
      const initial = values(form);
      // Native text input can also precede hydration.
      for (const field of form.querySelectorAll<HTMLInputElement | HTMLTextAreaElement>("[data-draft-default]")) {
        const index = initial.findIndex(([name]) => name === field.name);
        if (index >= 0) initial[index] = [field.name, field.defaultValue];
      }
      baseline.current = initial;
    }
    initialValues.set(form, baseline.current);
    form.dataset.guardReady = "true";
    function warn(event: BeforeUnloadEvent) {
      if (!hasUnsavedChanges(form ?? null)) return;
      event.preventDefault();
      event.returnValue = true;
    }
    window.addEventListener("beforeunload", warn);
    const navigate = (event: MouseEvent) => {
      const link = event.target instanceof Element ? event.target.closest<HTMLAnchorElement>("a[href]") : null;
      if (!link || link.target.toLowerCase() === "_blank" || link.hasAttribute("download") ||
        event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      let url: URL;
      try { url = new URL(link.href, location.href); } catch { return; }
      if (url.protocol !== "http:" && url.protocol !== "https:") return;
      if (url.origin === location.origin && url.pathname === location.pathname && url.search === location.search) return;
      if (hasUnsavedChanges(form) && !window.confirm(productVi.leaveForm)) {
        event.preventDefault();
        event.stopPropagation();
      }
    };
    document.addEventListener("click",navigate,true);
    return () => {
      initialValues.delete(form);
      delete form.dataset.guardReady;
      window.removeEventListener("beforeunload", warn);
      document.removeEventListener("click",navigate,true);
    };
  }, []);

  return <span ref={marker} hidden />;
}
