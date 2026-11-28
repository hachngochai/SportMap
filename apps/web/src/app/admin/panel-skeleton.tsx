import { productVi } from "@/i18n/product-vi";

export function AdminPanelSkeleton() {
  return <section aria-label={productVi.loadingPage} aria-busy="true" className="min-h-80">
    <p className="sr-only" role="status">{productVi.loadingPage}</p>
    <div className="route-skeleton grid gap-4" aria-hidden="true">
      <div className="h-12 rounded-xl bg-slate-100" />
      {[0, 1, 2].map(key => <div key={key} className="h-28 rounded-xl border border-slate-200 bg-white p-5">
        <div className="h-5 w-1/2 rounded bg-slate-100" />
        <div className="mt-4 h-4 w-2/3 rounded bg-slate-100" />
      </div>)}
    </div>
  </section>;
}
