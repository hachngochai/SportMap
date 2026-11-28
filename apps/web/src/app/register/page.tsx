import { redirect } from "next/navigation";
import { PageBackButton } from "@/app/page-back-button";
import { participationVi } from "@/i18n/participation-vi";
import { createAuthClient, getSessionUser } from "@/modules/auth/server";
import { signInDestination } from "@/modules/auth/destination";
import { AuthMascot } from "@/modules/auth/auth-mascot";
import { SignupForm } from "@/modules/auth/signup-form";

export default async function RegisterPage({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const next = signInDestination((await searchParams).next);
  if (await getSessionUser()) redirect(next);
  const enabled = (await createAuthClient()) !== null;
  const copy = participationVi.auth;
  return <main className="sm-auth-shell">
    <PageBackButton href={`/login?next=${encodeURIComponent(next)}`} label={copy.verify} />
    <div className="sm-auth-card">
      <AuthMascot variant="register" />
      <h1 className="text-2xl font-extrabold sm:text-3xl">{copy.register}</h1>
      <p className="mt-2 text-sm text-slate-600">{enabled ? copy.signupIntro : copy.disabled}</p>
      {enabled && <SignupForm next={next} />}
    </div>
  </main>;
}
