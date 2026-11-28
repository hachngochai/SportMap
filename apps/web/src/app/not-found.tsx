import { productVi } from "@/i18n/product-vi";
import { PageBackButton } from "./page-back-button";

export default function NotFoundPage() {
  return (
    <main className="mx-auto max-w-xl px-4 py-10 sm:px-6">
      <PageBackButton href="/" label={productVi.explore} />
      <h1 className="mt-3 text-2xl font-bold">{productVi.unavailablePage}</h1>
      <p className="mt-2 text-sm text-slate-700">{productVi.unavailablePageHelp}</p>
    </main>
  );
}
