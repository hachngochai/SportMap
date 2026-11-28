"use client";
import { Search } from "lucide-react";
import type { ComponentProps } from "react";
export function SearchBar({ id, label, input, submit }: {
  id: string; label: string; input: ComponentProps<"input">;
  submit?: { label: string; disabled: boolean; onClick: () => void };
}) {
  return <div className="search-bar">
    <label htmlFor={id} className="text-sm font-semibold">{label}</label>
    <div className="search-controls">
      <div className="search-input"><Search size={19} aria-hidden="true" /><input {...input} id={id} type="search" /></div>
      {submit && <button type="button" className="filter-button" disabled={submit.disabled} onClick={submit.onClick}>{submit.label}</button>}
    </div>
  </div>;
}
