import { readWebShell } from "@/modules/auth/web-shell";
import { AccountMenu } from "./account-menu";
import Link from "next/link";
import { UserRound } from "lucide-react";
import { authConfig } from "@/modules/auth/config";
import { getSessionUser } from "@/modules/auth/server";
import { BrandMark, BrandWordmark } from "@/modules/ui/brand-mark";
import { HeaderSoundButton } from "@/modules/ui/sound-controls";
import { PendingNavigation, PrimaryNav } from "./primary-nav";
import { accountVi } from "@/i18n/account-vi";
import { productVi } from "@/i18n/product-vi";
export async function SiteHeader({ feedback }: { feedback: boolean }) {
  const canSignIn = authConfig() !== null;
  const user = canSignIn && await getSessionUser();
  const shell = user ? await readWebShell() : null;
  const name = shell?.displayName.trim() ? shell.displayName : accountVi.account;
  return (
    <header className="site-header border-b border-slate-200 bg-white">
      <a className="skip-link" href="#main-content">{productVi.skip}</a>
      <div className="site-header-inner mx-auto flex max-w-[1280px] flex-wrap items-center justify-between gap-3 px-4 py-2 sm:px-8 lg:py-2.5">
        <Link href="/" prefetch={false} aria-label={accountVi.home} className="sm-brand-link relative inline-flex min-h-11 shrink-0 items-center gap-2.5 font-extrabold tracking-tight text-slate-950">
          <BrandMark size={38} />
          <BrandWordmark className="text-[18.5px]" />
          <PendingNavigation />
        </Link>
        <PrimaryNav canSignIn={canSignIn} />
        <div className="flex shrink-0 items-center gap-2">
          <HeaderSoundButton />
          {user ? <AccountMenu key={user.id} name={name} admin={shell?.admin} moderator={shell?.moderator} avatar={shell?.hasAvatar === true} feedback={feedback} /> : <Link href={canSignIn ? "/login?next=%2Faccount" : "/settings"} prefetch={false} className="sm-btn-soft">
            <UserRound size={18} aria-hidden="true" />{canSignIn ? accountVi.signIn : accountVi.settings}
          </Link>}
        </div>
      </div>
      {!canSignIn && <p id="preview-nav-note" className="mx-auto max-w-[1280px] px-4 pb-2 text-xs text-slate-600 sm:px-8">{productVi.previewNavigation}</p>}
    </header>
  );
}
