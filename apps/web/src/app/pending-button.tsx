"use client";

import { useFormStatus } from "react-dom";
import type { ComponentProps } from "react";
import { p0Vi } from "@/i18n/p0-vi";

export function PendingButton({ children, disabled, ...props }: ComponentProps<"button">) {
  const { pending } = useFormStatus();
  return <button {...props} disabled={disabled || pending} aria-busy={pending}>{pending ? p0Vi.pending : children}</button>;
}
