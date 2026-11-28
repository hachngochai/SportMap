"use client";

import {useState, useTransition} from "react";
import {useRouter} from "next/navigation";
import Link from "next/link";
import {Sparkles} from "lucide-react";
import {v6Vi} from "@/i18n/v6-vi";
import type {RecommendationReason} from "./contract";
import {lowerRecommendation} from "./actions";

const copy = v6Vi.recommendations;

export function RecommendationReasons({reasons,sport,boundary}: {reasons: RecommendationReason[];sport:string;boundary:string|null}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [result,setResult] = useState<"saved" | "failed" | null>(null);
  return <details className="v6-reasons">
    <summary className="cursor-pointer text-sm font-semibold" aria-label={copy.why + " " + reasons.map(reason => copy.reasons[reason]).join(" · ")}>
      <Sparkles size={15} aria-hidden="true"/>{reasons.map(reason => copy.reasons[reason]).join(" · ")}
    </summary>
    <div className="flex flex-wrap gap-2">
      <button type="button" className="filter-button" disabled={pending || result === "saved"} onClick={() => startTransition(async () => {
        const saved = await lowerRecommendation(sport,boundary).catch(() => false);
        setResult(saved ? "saved" : "failed");
        if (saved) router.refresh();
      })}>{pending ? v6Vi.saving : copy.lower}</button>
      <Link href="/settings#recommendations" prefetch={false} className="sm-action-link">{copy.change}</Link>
    </div>
    {result === "saved" && <p role="status" className="mt-1 text-sm">{v6Vi.saved}</p>}
    {result === "failed" && <p role="alert" className="mt-1 text-sm text-red-800">{v6Vi.network}</p>}
  </details>;
}
