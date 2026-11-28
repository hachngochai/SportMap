import Link from "next/link";
import { locationPrivacy } from "@/i18n/location-privacy";

export default async function PrivacyPage({ searchParams }: { searchParams: Promise<{ lang?: string }> }) {
  const language = (await searchParams).lang === "en" ? "en" : "vi";
  const copy = locationPrivacy[language];
  const nextLanguage = language === "vi" ? "en" : "vi";

  return (
    <main lang={language} className="mx-auto max-w-2xl px-6 py-12">
      <nav className="flex flex-wrap items-center justify-between gap-3 text-sm font-semibold text-emerald-800">
        <Link href="/">{copy.back}</Link>
        <Link href={`/privacy?lang=${nextLanguage}`} lang={nextLanguage}>{copy.otherLanguage}</Link>
      </nav>
      <h1 className="mt-6 text-3xl font-extrabold tracking-tight text-slate-950">{copy.title}</h1>
      <p className="mt-3 text-slate-700">{copy.intro}</p>
      {copy.sections.map((section) => (
        <section key={section.title} className="mt-6 rounded-xl border border-slate-200 bg-white p-5">
          <h2 className="text-lg font-bold text-slate-950">{section.title}</h2>
          <p className="mt-2 leading-relaxed text-slate-700">{section.body}</p>
        </section>
      ))}
    </main>
  );
}
