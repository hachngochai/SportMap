import { PageBackButton } from "@/app/page-back-button";
import { redirect } from "next/navigation";
import { vi } from "@/i18n/vi";
import { participationVi } from "@/i18n/participation-vi";
import { createAuthClient } from "@/modules/auth/server";
import { signInDestination } from "@/modules/auth/destination";
import { isPlayerProfilePath } from "@/modules/players/public-profile-path";
import { SignInForm } from "@/modules/auth/sign-in-form";
import { AuthMascot } from "@/modules/auth/auth-mascot";
import {v6Capabilities} from "@/config/v6";
import {destinationAfterLogin} from "@/modules/onboarding/server";

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ next?: string; password?: string; registered?: string; reauth?: string; oauth?: string }> }) {
  const query = await searchParams;
  const next = signInDestination(query.next ?? ((await v6Capabilities()).enabled ? "/" : undefined));
  const client = await createAuthClient();
  const renewProfileSession = query.reauth === "1" && isPlayerProfilePath(next);
  if (client && !renewProfileSession) {
    const { data: { user } } = await client.auth.getUser();
    if (user) {
      const access = await client.rpc("sportmap_account_access");
      if (access.error) throw new Error("Unable to verify account access");
      redirect(access.data === true ? await destinationAfterLogin(client, next) : "/account/restricted");
    }
  }
  const oauthNotice = query.oauth === "cancelled" || query.oauth === "failed" || query.oauth === "unavailable"
    ? participationVi.auth.oauth.callbackMessages[query.oauth]
    : null;

  return (
    <main className="sm-auth-shell">
      <PageBackButton href="/" label={vi.section} />
      <div className="sm-auth-card">
        <AuthMascot variant="login" celebrate={query.password === "updated" || query.registered === "1"} />
        <h1 className="text-2xl font-extrabold sm:text-3xl">{participationVi.auth.heading}</h1>
        <p className="mt-2 text-sm text-slate-600">{client ? participationVi.auth.intro : participationVi.auth.disabled}</p>
        {query.password === "updated" && <p role="status" className="mt-4 text-sm font-semibold text-emerald-800">{participationVi.auth.passwordUpdated}</p>}
        {query.registered === "1" && <p role="status" className="mt-4 text-sm font-semibold text-emerald-800">{participationVi.auth.registered}</p>}
        {oauthNotice && <p role="status" className="mt-4 text-sm font-medium text-amber-800">{oauthNotice}</p>}
        {client && <SignInForm next={next} />}
      </div>
    </main>
  );
}
