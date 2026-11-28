import Link from "next/link";
import { notFound } from "next/navigation";
import { PageBackButton } from "@/app/page-back-button";
import { productVi } from "@/i18n/product-vi";
import { swimmingV5Vi } from "@/i18n/swimming-v5-vi";
import { sessionLocationsEnabled } from "@/config/session-locations";
import { PageContainer, PageHeader } from "@/modules/ui/page";

export default async function SwimmingGuidePage() {
  if (!await sessionLocationsEnabled()) notFound();
  const copy = swimmingV5Vi.guide;
  return <PageContainer>
    <PageBackButton href="/?sport=swimming" label={productVi.sections.explore} />
    <PageHeader title={copy.title} />
    <div className="max-w-2xl">
      <section aria-labelledby="learn-swimming" className="mt-6 grid gap-2 border-b border-slate-200 pb-5">
        <h2 id="learn-swimming" className="text-lg font-bold">{copy.learn}</h2>
        <p className="mt-1 text-sm text-slate-700">{copy.needsInstruction}</p>
        <Link prefetch={false} href="/intents?sport=swimming&purpose=learn-swimming" className="primary-button justify-self-start">
          {copy.learnPosts}
        </Link>
        <a href="https://anhvienswimclub.com/gioi-thieu/" target="_blank" rel="noopener noreferrer" className="sm-action-link justify-self-start">
          {copy.school}
        </a>
      </section>
      <section aria-labelledby="open-water" className="mt-5 grid gap-2">
        <h2 id="open-water" className="text-lg font-bold">{copy.water}</h2>
        <p className="text-sm font-semibold">{copy.waterScope}</p>
        <p className="text-sm text-slate-700">{copy.waterHelp}</p>
        <Link prefetch={false} href="/intents?sport=swimming&purpose=open-water-info" className="filter-button justify-self-start">{copy.waterPosts}</Link>
        <a href="https://crossisland.com.vn/boi-vuot-bien-ly-son-2026/quy-dinh-thi-dau-1.html" target="_blank" rel="noopener noreferrer"
          className="sm-action-link justify-self-start">{copy.waterExample}</a>
      </section>
    </div>
  </PageContainer>;
}
