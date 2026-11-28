import { notFound } from "next/navigation";
import { coreVi as copy } from "@/i18n/core-vi";
import { coreFeaturesEnabled } from "@/config/features";
import { requireUser } from "@/modules/auth/guard";
import { DeleteAccountForm } from "@/modules/auth/delete-account-form";
import { PageBackButton } from "@/app/page-back-button";
import { accountVi } from "@/i18n/account-vi";

export default async function DeletePage() {
  await requireUser("/account/delete");
  if (!(await coreFeaturesEnabled())) notFound();
  return (
    <main className="mx-auto max-w-xl px-4 py-8 sm:px-6">
      <PageBackButton href="/account" label={accountVi.account} />
      <h1 className="text-2xl font-bold">{copy.deleteAccount}</h1>
      <p className="mt-3 text-sm text-slate-700">{copy.deletionHelp}</p>
      <DeleteAccountForm />
    </main>
  );
}
