"use client";

import { useState } from "react";
import Link from "next/link";
import type * as echarts from "echarts";
import { ArrowUpRight } from "lucide-react";
import { useLocale } from "@/lib/locale-context";
import {
  FT_COLORS,
  formatDelta,
  formatPeriodDate,
  formatUnitValue,
} from "@/lib/format";
import { ChartCanvas } from "./ChartCanvas";
import type { ChartPayload, Manifest } from "@/lib/types";

interface HomeDashboardProps {
  manifest: Manifest;
  charts: ChartPayload[];
}

function buildSparkOption(chart: ChartPayload): echarts.EChartsOption {
  const sliceCount =
    chart.frequency === "quarterly" ? 24 : chart.id === "reer_zscore" ? 180 : 60;
  const rows = chart.data.slice(-sliceCount);
  const dates = rows.map((r) => r.date);

  if (chart.id === "gdp_growth_contributions") {
    return {
      animation: false,
      grid: { left: 2, right: 2, top: 4, bottom: 2 },
      xAxis: { type: "category", data: dates, show: false },
      yAxis: { type: "value", show: false },
      tooltip: { show: false },
      series: [
        {
          type: "bar",
          data: rows.map((r) => {
            const v = Number(r.gdp_yoy ?? 0);
            return {
              value: v,
              itemStyle: { color: v >= 0 ? FT_COLORS.oxford : FT_COLORS.claret },
            };
          }),
          barWidth: "68%",
        },
      ],
    };
  }

  const primaryKey: string =
    chart.id === "reer_zscore"
      ? "z_cpi"
      : chart.id === "core_current_account_12m"
        ? "ca_total_12m"
        : chart.id === "supply_vs_demand_gap"
          ? "card_yoy_z"
          : (chart.series_meta[0]?.key ?? "");

  const secondaryKey =
    chart.id === "policy_rate_vs_cpi"
      ? "cpi_yoy"
      : chart.id === "goods_vs_services_inflation"
        ? "goods_yoy"
        : chart.id === "core_current_account_12m"
          ? "ca_ex_gold_energy_12m"
          : chart.id === "real_rates_spread"
            ? "real_policy_ex_post"
            : null;

  const series: echarts.SeriesOption[] = [
    {
      type: "line",
      data: rows.map((r) =>
        primaryKey ? ((r[primaryKey] as number | null) ?? null) : null
      ),
      showSymbol: false,
      smooth: false,
      step: chart.id === "policy_rate_vs_cpi" ? "end" : undefined,
      lineStyle: { color: FT_COLORS.claret, width: 1.8 },
      areaStyle: { color: "rgba(153, 15, 61, 0.08)" },
      markLine:
        chart.reference_lines && chart.reference_lines.length > 0
          ? {
              symbol: "none",
              silent: true,
              label: { show: false },
              lineStyle: { color: "#A7998C", width: 1, type: "dashed" },
              data: [{ yAxis: 0 }],
            }
          : undefined,
    },
  ];

  if (secondaryKey) {
    series.push({
      type: "line",
      data: rows.map((r) => (r[secondaryKey] as number | null) ?? null),
      showSymbol: false,
      lineStyle: { color: FT_COLORS.oxford, width: 1.4, type: "solid" },
    });
  }

  return {
    animation: false,
    grid: { left: 2, right: 2, top: 6, bottom: 2 },
    xAxis: { type: "category", data: dates, show: false, boundaryGap: false },
    yAxis: {
      type: "value",
      show: false,
      scale:
        chart.id !== "dollarization_composition" &&
        chart.id !== "core_current_account_12m",
    },
    tooltip: { show: false },
    series,
  };
}

export function HomeDashboard({ manifest, charts }: HomeDashboardProps) {
  const { locale } = useLocale();
  const [activeModule, setActiveModule] = useState<string>("all");

  const sortedModules = [...manifest.modules].sort((a, b) => a.order - b.order);
  const visibleModules =
    activeModule === "all"
      ? sortedModules
      : sortedModules.filter((m) => m.id === activeModule);

  const chartsByModule = new Map<string, ChartPayload[]>();
  for (const ch of charts) {
    const arr = chartsByModule.get(ch.module) ?? [];
    arr.push(ch);
    chartsByModule.set(ch.module, arr);
  }

  return (
    <main className="mx-auto max-w-7xl px-4 py-4 sm:px-6">
      <div className="mb-5 border-b border-ft-rule pb-3">
        <div className="flex flex-col gap-2.5 lg:flex-row lg:items-center lg:justify-between">
          <p className="max-w-xl font-serif text-[13.5px] leading-snug text-ft-ink/90">
            {locale === "tr"
              ? "Para politikasından enflasyon ana eğilimine, dolarizasyondan GSYH katkılarına 10 temel yapısal gösterge."
              : "Ten core structural indicators from monetary transmission and inflation to dollarization and GDP growth."}
          </p>

          <nav
            aria-label={locale === "tr" ? "Makro modüller" : "Macro modules"}
            className="flex flex-wrap gap-1.5"
          >
            <button
              type="button"
              onClick={() => setActiveModule("all")}
              className={`border px-2.5 py-1 text-[11px] font-medium tracking-[0.03em] transition-colors ${
                activeModule === "all"
                  ? "border-ft-ink bg-ft-ink text-ft-paper"
                  : "border-ft-rule bg-ft-card text-ft-ink hover:border-ft-ink"
              }`}
            >
              {locale === "tr" ? "Tümü (10)" : "All (10)"}
            </button>
            {sortedModules.map((mod) => (
              <button
                key={mod.id}
                type="button"
                onClick={() => setActiveModule(mod.id)}
                className={`border px-2.5 py-1 text-[11px] font-medium tracking-[0.03em] transition-colors ${
                  activeModule === mod.id
                    ? "border-ft-claret bg-ft-claret text-white"
                    : "border-ft-rule bg-ft-card text-ft-ink hover:border-ft-ink"
                }`}
              >
                {mod.title[locale]}
              </button>
            ))}
          </nav>
        </div>
      </div>

      <div className="space-y-6">
        {visibleModules.map((mod) => {
          const modCharts = chartsByModule.get(mod.id) ?? [];
          if (modCharts.length === 0) return null;

          return (
            <section key={mod.id} id={mod.id} className="space-y-2.5">
              <div className="flex items-baseline justify-between border-t-2 border-ft-ink pt-1.5">
                <h2 className="font-serif text-base font-bold text-ft-ink sm:text-lg">
                  <span className="mr-1.5 font-mono text-xs font-medium text-ft-claret">
                    0{mod.order}
                  </span>
                  {mod.title[locale]}
                </h2>
                <span className="text-[10px] font-medium uppercase tracking-[0.12em] text-ft-muted">
                  {modCharts.length}{" "}
                  {locale === "tr" ? "gösterge" : modCharts.length > 1 ? "charts" : "chart"}
                </span>
              </div>

              <div className="grid grid-cols-1 gap-3.5 md:grid-cols-2">
                {modCharts.map((chart) => {
                  const kpis = chart.kpis.filter(Boolean);
                  const primary = kpis[0];

                  return (
                    <Link
                      key={chart.id}
                      href={`/grafik/${chart.slug}`}
                      className="group flex flex-col justify-between border border-ft-rule bg-ft-card p-3.5 transition-colors hover:border-ft-ink"
                    >
                      <div>
                        <div className="flex items-start justify-between gap-2">
                          <h3 className="font-serif text-[15px] font-bold leading-snug text-ft-ink group-hover:text-ft-claret">
                            {chart.title[locale]}
                          </h3>
                          <div className="flex shrink-0 items-center gap-1 text-[10px] font-medium uppercase tracking-[0.06em] text-ft-muted">
                            <span>
                              {formatPeriodDate(
                                chart.latest_date,
                                locale,
                                chart.frequency,
                                chart.data[chart.data.length - 1]?.quarter
                              )}
                            </span>
                            <ArrowUpRight className="h-3.5 w-3.5 text-ft-muted transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-ft-claret" />
                          </div>
                        </div>

                        <p className="mt-0.5 truncate text-[11px] text-ft-muted">
                          {chart.subtitle[locale]}
                        </p>

                        <div className="my-2 border-y border-ft-rule/60 py-1">
                          <ChartCanvas option={buildSparkOption(chart)} height={64} />
                        </div>
                      </div>

                      <div className="grid grid-cols-3 gap-2 pt-0.5">
                        {kpis.slice(0, 3).map((kpi, idx) =>
                          kpi ? (
                            <div key={kpi.key} className="min-w-0">
                              <div className="truncate text-[9.5px] font-medium uppercase tracking-[0.05em] text-ft-muted">
                                {kpi.label[locale]}
                              </div>
                              <div className="mt-0.5 flex flex-wrap items-baseline gap-x-1.5">
                                <span
                                  className={`font-mono text-sm font-semibold tabular-nums ${
                                    idx === 0 && primary ? "text-ft-claret" : "text-ft-ink"
                                  }`}
                                >
                                  {formatUnitValue(kpi.value, kpi.unit, locale)}
                                </span>
                                {kpi.delta !== null && (
                                  <span className="font-mono text-[9.5px] text-ft-muted tabular-nums">
                                    {formatDelta(kpi.delta, kpi.delta_unit, locale)}
                                  </span>
                                )}
                              </div>
                            </div>
                          ) : null
                        )}
                      </div>
                    </Link>
                  );
                })}
              </div>
            </section>
          );
        })}
      </div>
    </main>
  );
}