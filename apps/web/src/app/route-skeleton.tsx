import { productVi } from "@/i18n/product-vi";
import {PageContainer,PageHeader} from "@/modules/ui/page";

export function RouteSkeleton({ title,description }: { title: string;description?:string }) {
  return <PageContainer aria-busy="true" aria-label={productVi.loadingPage}>
    <PageHeader title={title} description={description}/>
    <p role="status" className="sr-only">{productVi.loadingPage}</p>
    <div aria-hidden="true" className="route-skeleton mt-5 grid gap-4">
      <div className="sm-skeleton-bar h-12 rounded-xl bg-slate-100" />
      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {[0, 1, 2].map(key => <div key={key} className="rounded-2xl border border-slate-200 bg-white p-5">
          <div className="sm-skeleton-bar h-5 w-2/3 rounded bg-slate-100" />
          <div className="sm-skeleton-bar mt-3 h-4 w-1/2 rounded bg-slate-100" />
          <div className="sm-skeleton-bar mt-5 h-10 w-28 rounded-xl bg-slate-100" />
        </div>)}
      </div>
    </div>
  </PageContainer>;
}
