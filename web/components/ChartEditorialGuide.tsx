"use client";

import { useLocale } from "@/lib/locale-context";
import { CHART_GUIDES } from "@/lib/chart-guides";

export function ChartEditorialGuide({ chartId }: { chartId: string }) {
  const { locale } = useLocale();
  const guide = CHART_GUIDES[chartId];

  if (!guide) return null;

  return (
    <section className="mt-5 border border-ft-rule bg-ft-tint/45">
      <div className="flex items-center justify-between border-b border-ft-rule border-t-2 border-t-ft-claret bg-ft-tint/80 px-3.5 py-2 sm:px-4">
        <span className="text-[10px] font-semibold uppercase tracking-[0.14em] text-ft-claret">
          {locale === "tr" ? "Analitik Rehber" : "Analytical Guide"}
        </span>
        <span className="font-serif text-xs italic text-ft-muted">
          {locale === "tr"
            ? "Bu gösterge ne anlatıyor ve nasıl okunmalı?"
            : "What this indicator measures and how to interpret it"}
        </span>
      </div>

      <div className="grid grid-cols-1 divide-y divide-ft-rule/70 lg:grid-cols-3 lg:divide-x lg:divide-y-0">
        <div className="p-3.5 sm:p-4">
          <h2 className="font-serif text-sm font-bold text-ft-ink">
            {locale === "tr" ? "Ne Gösteriyor?" : "What It Shows"}
          </h2>
          <p className="mt-1.5 text-xs leading-relaxed text-ft-ink/90">
            {guide.whatItShows[locale]}
          </p>
        </div>

        <div className="p-3.5 sm:p-4">
          <h2 className="font-serif text-sm font-bold text-ft-ink">
            {locale === "tr" ? "Neden Önemli?" : "Why It Matters"}
          </h2>
          <p className="mt-1.5 text-xs leading-relaxed text-ft-ink/90">
            {guide.whyItMatters[locale]}
          </p>
        </div>

        <div className="p-3.5 sm:p-4">
          <h2 className="font-serif text-sm font-bold text-ft-ink">
            {locale === "tr" ? "Nasıl Okunmalı?" : "How to Read"}
          </h2>
          <ul className="mt-1.5 space-y-1.5 text-xs leading-relaxed text-ft-ink/90">
            {guide.howToRead[locale].map((point) => (
              <li key={point} className="flex items-start gap-2">
                <span
                  aria-hidden="true"
                  className="mt-[6px] h-1.5 w-1.5 shrink-0 bg-ft-claret"
                />
                <span>{point}</span>
              </li>
            ))}
          </ul>
        </div>
      </div>

      <div className="border-t border-ft-rule/80 bg-ft-card/70 px-3.5 py-2 text-[11px] leading-relaxed text-ft-muted sm:px-4">
        <strong className="font-semibold uppercase tracking-[0.06em] text-ft-ink">
          {locale === "tr" ? "Yorumlama Notu: " : "Key Caveat: "}
        </strong>
        {guide.watchOut[locale]}
      </div>
    </section>
  );
}