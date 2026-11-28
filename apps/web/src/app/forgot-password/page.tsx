import Link from "next/link";
import { PageBackButton } from "@/app/page-back-button";
import { participationVi } from "@/i18n/participation-vi";
import { authConfig } from "@/modules/auth/config";
import { signInDestination } from "@/modules/auth/destination";
import { AuthMascot } from "@/modules/auth/auth-mascot";
import { RecoveryForm } from "@/modules/auth/recovery-form";

export default async function ForgotPasswordPage({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const next = signInDestination((await searchParams).next);
  const copy = participationVi.auth;
  const enabled = authConfig() !== null;
  return <main className="sm-auth-shell">
    <PageBackButton href={`/login?next=${encodeURIComponent(next)}`} label={copy.verify} />
    <div className="sm-auth-card">
      <AuthMascot variant="recovery" />
      <h1 className="text-2xl font-extrabold sm:text-3xl">{copy.forgotPassword}</h1>
      <p className="mt-2 text-sm text-slate-600">{enabled ? copy.recoveryIntro : copy.disabled}</p>
      {enabled && <RecoveryForm next={next} />}
      <Link prefetch={false} href={`/login?next=${encodeURIComponent(next)}`} className="mt-6 inline-flex text-sm font-semibold text-emerald-800">{copy.backToLogin}</Link>
    </div>
  </main>;
}
