import Link from "next/link";
import { swimmingV5Vi as copy } from "@/i18n/swimming-v5-vi";

export function PoolAdmissionFields({ minimum }: { minimum: number }) {
  return <fieldset className="mb-3 grid gap-1 border-b border-slate-200 pb-3">
    <legend className="mb-1 text-sm font-semibold">{copy.minimumValue(minimum)}</legend>
    <input type="hidden" name="pool_minimum_terms" value={minimum} />
    <label className="flex min-h-11 items-center gap-2 text-sm">
      <input type="checkbox" name="pool_agree" required />{copy.acceptMinimum(minimum)}
    </label>
    <Link prefetch={false} href="/swimming/guide#learn-swimming" className="sm-action-link justify-self-start">{copy.guide.learn}</Link>
  </fieldset>;
}
