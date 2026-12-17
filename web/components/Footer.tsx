"use client";

import { useLocale } from "@/lib/locale-context";
import type { Manifest } from "@/lib/types";

export function Footer({ manifest }: { manifest: Manifest }) {
  const { locale } = useLocale();

  return (
    <footer className="mt-8 border-t-2 border-ft-ink bg-ft-tint/60">
      <div className="mx-auto max-w-7xl px-4 py-5 text-[11px] text-ft-muted sm:px-6">
        <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
          <div className="max-w-2xl space-y-1">
            <p className="font-serif text-sm font-semibold text-ft-ink">
              {manifest.project.name[locale]}
            </p>
            <p className="leading-relaxed">
              {locale === "tr"
                ? "Tüm seriler Türkiye Cumhuriyet Merkez Bankası EVDS3 servisi üzerinden otomatik çekilerek R ile işlenmektedir. Açık erişimli analitik referans amaçlıdır; yatırım tavsiyesi niteliği taşımaz."
                : "All series are fetched automatically from the Central Bank of the Republic of Türkiye (CBRT) EVDS3 API and processed in R. Published as an open-access analytical reference; not investment advice."}
            </p>
          </div>
          <div className="text-left font-mono text-[10px] sm:text-right">
            <p>2025=100 · {locale === "tr" ? "Baz Yılı" : "Base Year"}</p>
            <p>{locale === "tr" ? "Son derleme" : "Last build"}: {manifest.as_of_date}</p>
          </div>
        </div>
      </div>
    </footer>
  );
}