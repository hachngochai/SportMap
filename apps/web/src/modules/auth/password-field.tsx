"use client";

import { useId, useState } from "react";
import { participationVi } from "@/i18n/participation-vi";

export function PasswordField({ name = "password", label, newPassword = false }: {
  name?: string; label: string; newPassword?: boolean;
}) {
  const id = useId();
  const [visible, setVisible] = useState(false);
  const copy = participationVi.auth;
  return <div className="grid min-w-0 gap-2">
    <label htmlFor={id} className="text-sm font-semibold">{label}</label>
    <div className="relative min-w-0">
      <input id={id} name={name} type={visible ? "text" : "password"} required
        autoComplete={newPassword ? "new-password" : "current-password"}
        minLength={newPassword ? 10 : 1} maxLength={newPassword ? 128 : 1024}
        className="w-full min-w-0 rounded-xl border border-slate-300 bg-white py-3 pr-20 pl-3.5 transition-colors focus:border-emerald-700" />
      <button type="button" aria-controls={id} aria-pressed={visible}
        aria-label={`${visible ? copy.hidePassword : copy.showPassword}: ${label}`}
        onClick={() => setVisible(!visible)}
        className="absolute inset-y-0 right-0 min-w-16 rounded-lg px-3 text-sm font-semibold text-emerald-800">
        {visible ? copy.hide : copy.show}
      </button>
    </div>
  </div>;
}
