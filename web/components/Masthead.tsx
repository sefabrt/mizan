"use client";

import Link from "next/link";
import { useLocale } from "@/lib/locale-context";
import { formatNum, formatPeriodDate } from "@/lib/format";
import type { Manifest } from "@/lib/types";

interface MastheadProps {
  manifest: Manifest;
}

export function Masthead({ manifest }: MastheadProps) {
  const { locale, setLocale } = useLocale();
  const policyRateKpi = manifest.charts[0]?.kpis?.[0];
  const snap = manifest.live_snapshot;

  const tickerItems = [
    {
      label: locale === "tr" ? "Politika" : "Policy Rate",
      value: policyRateKpi ? `${formatNum(policyRateKpi.value, locale, 2)}%` : "—",
      date: policyRateKpi
        ? formatPeriodDate(policyRateKpi.date, locale, "monthly")
        : "",
    },
    {
      label: locale === "tr" ? "AOFM" : "WAFC",
      value: `${formatNum(snap.wafc.value, locale, 2)}%`,
      date: formatPeriodDate(snap.wafc.date, locale, "daily"),
    },
    {
      label: "TLREF",
      value: `${formatNum(snap.tlref.value, locale, 2)}%`,
      date: formatPeriodDate(snap.tlref.date, locale, "daily"),
    },
    {
      label: locale === "tr" ? "Koridor" : "Corridor",
      value: `${formatNum(snap.corridor_bid.value, locale, 1)}–${formatNum(
        snap.corridor_ask.value,
        locale,
        1
      )}%`,
      date: formatPeriodDate(snap.corridor_ask.date, locale, "daily"),
    },
    {
      label: locale === "tr" ? "Mevduat (≤3A)" : "Deposit (≤3M)",
      value: `${formatNum(snap.deposit_try_3m.value, locale, 2)}%`,
      date: formatPeriodDate(snap.deposit_try_3m.date, locale, "weekly"),
    },
    {
      label: "USD/TRY",
      value: formatNum(snap.usdtry.value, locale, 2),
      date: formatPeriodDate(snap.usdtry.date, locale, "monthly"),
    },
  ];

  return (
    <header className="w-full border-b border-ft-rule bg-ft-paper">
      <div className="mx-auto max-w-7xl px-4 sm:px-6">
        <div className="flex items-center justify-between py-1 text-[10px] uppercase tracking-[0.12em] text-ft-muted">
          <span>
            {locale === "tr"
              ? `${manifest.project.source.tr} · Güncelleme: ${formatPeriodDate(
                  manifest.as_of_date,
                  locale,
                  "daily"
                )}`
              : `${manifest.project.source.en} · Updated: ${formatPeriodDate(
                  manifest.as_of_date,
                  locale,
                  "daily"
                )}`}
          </span>

          <div
            role="group"
            aria-label={locale === "tr" ? "Dil seçimi" : "Language selector"}
            className="flex items-center border border-ft-rule bg-ft-card"
          >
            <button
              type="button"
              onClick={() => setLocale("tr")}
              className={`px-2 py-0.5 text-[10px] font-semibold tracking-[0.08em] transition-colors ${
                locale === "tr"
                  ? "bg-ft-ink text-ft-paper"
                  : "text-ft-muted hover:text-ft-ink"
              }`}
            >
              TR
            </button>
            <button
              type="button"
              onClick={() => setLocale("en")}
              className={`px-2 py-0.5 text-[10px] font-semibold tracking-[0.08em] transition-colors ${
                locale === "en"
                  ? "bg-ft-ink text-ft-paper"
                  : "text-ft-muted hover:text-ft-ink"
              }`}
            >
              EN
            </button>
          </div>
        </div>

        <div className="ft-double-rule flex flex-col items-center justify-between gap-0.5 py-2 sm:flex-row sm:items-baseline">
          <Link href="/" className="group inline-flex items-baseline gap-3">
            <h1 className="font-serif text-2xl font-bold uppercase tracking-[0.06em] text-ft-ink sm:text-3xl">
              {manifest.project.name[locale]}
            </h1>
            <span className="hidden text-[10px] font-medium uppercase tracking-[0.18em] text-ft-claret sm:inline">
              {locale === "tr"
                ? "Türkiye Makroekonomik Gözlem ve Analitik Platformu"
                : "Türkiye Macroeconomic Observatory & Analytics"}
            </span>
          </Link>
          <span className="text-[10px] font-medium uppercase tracking-[0.16em] text-ft-claret sm:hidden">
            {locale === "tr" ? "Makroekonomik Analitik" : "Macro Analytics"}
          </span>
          <span className="hidden font-mono text-[10px] text-ft-muted lg:inline">
            2025=100 · {locale === "tr" ? "Açık Erişim" : "Open Access"}
          </span>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-x-5 gap-y-1 py-1.5 text-[11px]">
          {tickerItems.map((item) => (
            <div key={item.label} className="flex items-baseline gap-1.5">
              <span className="text-[10px] font-medium uppercase tracking-[0.05em] text-ft-muted">
                {item.label}
              </span>
              <span className="font-mono text-[11px] font-semibold text-ft-ink tabular-nums">
                {item.value}
              </span>
              <span className="hidden text-[9.5px] text-ft-muted xl:inline">
                {item.date}
              </span>
            </div>
          ))}
        </div>
      </div>
    </header>
  );
}