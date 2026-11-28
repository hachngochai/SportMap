"use client";

import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { productVi } from "@/i18n/product-vi";
import { PendingNavigation } from "./primary-nav";

export function PageBackButton({ href, label }: { href: string; label: string; formId?: string }) {
  return (
    <Link href={href} replace prefetch={false} className="page-back">
      <ArrowLeft size={18} aria-hidden="true" />
      {productVi.back} · {label}
      <PendingNavigation />
    </Link>
  );
}
