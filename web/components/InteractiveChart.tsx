"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import type * as echarts from "echarts";
import { ArrowLeft, Download } from "lucide-react";
import { useLocale } from "@/lib/locale-context";
import {
  FT_COLORS,
  exportRowsToCsv,
  formatDelta,
  formatNum,
  formatPeriodDate,
  formatUnitValue,
} from "@/lib/format";
import { ChartCanvas } from "./ChartCanvas";
import { ChartEditorialGuide } from "./ChartEditorialGuide";
import type {
  ChartPayload,
  DataRow,
  Locale,
  LocalizedText,
  RegimeBand,
} from "@/lib/types";

type TimeRange = "3Y" | "5Y" | "10Y" | "ALL";

interface SeriesSpec {
  key: string;
  label: LocalizedText;
  color: string;
  type: "line" | "bar";
  unit: string;
  step?: "end";
  dashed?: boolean;
  area?: boolean;
  stack?: string;
  yAxisIndex?: number;
  width?: number;
}

interface ViewSpec {
  id: string;
  label: LocalizedText;
  rows: DataRow[];
  frequency: "monthly" | "weekly" | "quarterly";
  unit: string;
  series: SeriesSpec[];
  refLines?: { value: number; label: LocalizedText }[];
  regimes?: RegimeBand[];
  dualY?: { leftLabel: string; rightLabel: string; rightUnit: string };
  scaleY?: boolean;
}

interface TooltipItem {
  axisValueLabel?: string;
  dataIndex?: number;
  seriesName?: string;
  color?: string;
  value?: number | string | null;
}

function getViews(chart: ChartPayload): ViewSpec[] {
  const f = chart.frequency;
  const d = chart.data;
  const sec = chart.secondary;

  switch (chart.id) {
    case "policy_rate_vs_cpi":
      return [
        {
          id: "main",
          label: { tr: "Faiz & Enflasyon", en: "Rates & CPI" },
          rows: d,
          frequency: f,
          unit: "%",
          regimes: chart.regimes,
          series: [
            { key: "policy_rate", label: { tr: "Politika Faizi (1H Repo)", en: "Policy Rate (1W Repo)" }, color: FT_COLORS.claret, type: "line", step: "end", unit: "%", width: 2.4 },
            { key: "wafc", label: { tr: "AOFM (Aylık Ort.)", en: "WAFC (Monthly Avg.)" }, color: FT_COLORS.oxford, type: "line", unit: "%", width: 1.8 },
            { key: "cpi_yoy", label: { tr: "Yıllık TÜFE", en: "Headline CPI (YoY)" }, color: FT_COLORS.slate, type: "line", unit: "%", width: 2 },
            { key: "corridor_bid", label: { tr: "Gecelik Borçlanma", en: "O/N Borrowing" }, color: FT_COLORS.muted, type: "line", dashed: true, unit: "%", width: 1.2 },
            { key: "corridor_ask", label: { tr: "Gecelik Borç Verme", en: "O/N Lending" }, color: FT_COLORS.muted, type: "line", dashed: true, unit: "%", width: 1.2 },
          ],
        },
      ];

    case "real_rates_spread":
      return [
        {
          id: "real",
          label: { tr: "Reel Faizler (Fisher)", en: "Real Rates (Fisher)" },
          rows: d,
          frequency: f,
          unit: "%",
          refLines: [{ value: 0, label: { tr: "Nötr (0%)", en: "Neutral (0%)" } }],
          series: [
            { key: "real_policy_ex_ante", label: { tr: "Ex-Ante Reel Politika", en: "Ex-Ante Real Policy" }, color: FT_COLORS.claret, type: "line", unit: "%", width: 2.3 },
            { key: "real_policy_ex_post", label: { tr: "Ex-Post Reel Politika", en: "Ex-Post Real Policy" }, color: FT_COLORS.slate, type: "line", unit: "%", width: 1.8 },
            { key: "real_deposit_ex_ante", label: { tr: "Ex-Ante Reel Mevduat (≤3A)", en: "Ex-Ante Real Deposit (≤3M)" }, color: FT_COLORS.oxford, type: "line", unit: "%", width: 2 },
          ],
        },
        {
          id: "exp",
          label: { tr: "12A Enflasyon Beklentileri", en: "12M Inflation Expectations" },
          rows: d.filter((r) => r.exp_market !== null),
          frequency: f,
          unit: "%",
          series: [
            { key: "exp_market", label: { tr: "Piyasa Katılımcıları", en: "Market Participants" }, color: FT_COLORS.teal, type: "line", unit: "%", width: 2.2 },
            { key: "exp_real", label: { tr: "Reel Sektör", en: "Real Sector" }, color: FT_COLORS.amber, type: "line", unit: "%", width: 2 },
            { key: "exp_hh", label: { tr: "Hanehalkı", en: "Households" }, color: FT_COLORS.claret, type: "line", dashed: true, unit: "%", width: 1.8 },
          ],
        },
      ];

    case "cpi_yoy_vs_sa_mom":
      return [
        {
          id: "annual",
          label: { tr: "Yıllık & 3A İvme (%)", en: "YoY & 3M Trend (%)" },
          rows: d,
          frequency: f,
          unit: "%",
          series: [
            { key: "cpi_yoy", label: { tr: "Yıllık Manşet TÜFE", en: "Headline CPI (YoY)" }, color: FT_COLORS.slate, type: "line", unit: "%", width: 2.2 },
            { key: "cpi_sa_3m_ann", label: { tr: "3A Yıllıklandırılmış (MA)", en: "3M Annualized (SA)" }, color: FT_COLORS.claret, type: "line", unit: "%", width: 2 },
          ],
        },
        {
          id: "monthly",
          label: { tr: "Aylık Ana Eğilim (MA)", en: "Monthly Underlying (SA)" },
          rows: d,
          frequency: f,
          unit: "%",
          refLines: [{ value: 0, label: { tr: "0%", en: "0%" } }],
          series: [
            { key: "cpi_sa_mom", label: { tr: "Aylık TÜFE (MA)", en: "CPI MoM (SA)" }, color: FT_COLORS.oxford, type: "bar", unit: "%" },
            { key: "core_b_sa_mom", label: { tr: "Çekirdek B (MA)", en: "Core B (SA)" }, color: FT_COLORS.teal, type: "line", unit: "%", width: 2 },
            { key: "core_c_sa_mom", label: { tr: "Çekirdek C (MA)", en: "Core C (SA)" }, color: FT_COLORS.claret, type: "line", unit: "%", width: 2.2 },
          ],
        },
      ];

    case "goods_vs_services_inflation":
      return [
        {
          id: "yoy",
          label: { tr: "Alt Kırılımlar (YoY)", en: "Components (YoY)" },
          rows: d,
          frequency: f,
          unit: "%",
          series: [
            { key: "services_yoy", label: { tr: "Hizmet", en: "Services" }, color: FT_COLORS.claret, type: "line", unit: "%", width: 2.3 },
            { key: "goods_yoy", label: { tr: "Mallar", en: "Goods" }, color: FT_COLORS.oxford, type: "line", unit: "%", width: 2 },
            { key: "rent_yoy", label: { tr: "Kira", en: "Rent" }, color: FT_COLORS.amber, type: "line", dashed: true, unit: "%", width: 1.8 },
            { key: "core_b_yoy", label: { tr: "Çekirdek B", en: "Core B" }, color: FT_COLORS.teal, type: "line", unit: "%", width: 1.5 },
            { key: "core_c_yoy", label: { tr: "Çekirdek C", en: "Core C" }, color: FT_COLORS.slate, type: "line", unit: "%", width: 1.5 },
          ],
        },
        {
          id: "spread",
          label: { tr: "Hizmet − Mal Makası", en: "Services − Goods Spread" },
          rows: d,
          frequency: f,
          unit: "pp",
          refLines: [{ value: 0, label: { tr: "0 pp", en: "0 pp" } }],
          series: [
            { key: "spread_svc_goods", label: { tr: "Hizmet − Mal (pp)", en: "Services − Goods (pp)" }, color: FT_COLORS.claret, type: "line", area: true, unit: "pp", width: 2 },
          ],
        },
      ];

    case "credit_growth": {
      const views: ViewSpec[] = [
        {
          id: "real_yoy",
          label: { tr: "Aylık Reel (YoY)", en: "Monthly Real (YoY)" },
          rows: d,
          frequency: "monthly",
          unit: "%",
          refLines: [{ value: 0, label: { tr: "Reel 0%", en: "Real 0%" } }],
          series: [
            { key: "total_real_yoy", label: { tr: "Toplam Yurt İçi Kredi", en: "Total Domestic Credit" }, color: FT_COLORS.claret, type: "line", unit: "%", width: 2.3 },
            { key: "corp_real_yoy", label: { tr: "Şirketler (Mevduat B.)", en: "Corporate (Deposit B.)" }, color: FT_COLORS.oxford, type: "line", unit: "%", width: 1.9 },
            { key: "hh_real_yoy", label: { tr: "Hanehalkı (Mevduat B.)", en: "Household (Deposit B.)" }, color: FT_COLORS.teal, type: "line", unit: "%", width: 1.9 },
          ],
        },
      ];
      if (sec?.weekly_momentum) {
        views.push({
          id: "weekly",
          label: { tr: "Haftalık 13H İvme (Nom.)", en: "Weekly 13W Mom. (Nom.)" },
          rows: sec.weekly_momentum.data,
          frequency: "weekly",
          unit: "%",
          refLines: [{ value: 0, label: { tr: "0%", en: "0%" } }],
          series: [
            { key: "total_13w_ann", label: { tr: "Toplam (13H Yıl.)", en: "Total (13W Ann.)" }, color: FT_COLORS.claret, type: "line", unit: "%", width: 2.3 },
            { key: "cons_13w_ann", label: { tr: "Tüketici", en: "Consumer" }, color: FT_COLORS.oxford, type: "line", unit: "%", width: 1.8 },
            { key: "card_hh_13w_ann", label: { tr: "Bireysel Kredi Kartı", en: "Personal Cards" }, color: FT_COLORS.amber, type: "line", unit: "%", width: 1.6 },
            { key: "comm_try_13w_ann", label: { tr: "Ticari TL", en: "Commercial TRY" }, color: FT_COLORS.teal, type: "line", unit: "%", width: 1.8 },
            { key: "comm_fx_13w_ann", label: { tr: "Ticari YP (TL Karş.)", en: "Commercial FX (TRY eq.)" }, color: FT_COLORS.slate, type: "line", dashed: true, unit: "%", width: 1.6 },
          ],
        });
      }
      return views;
    }

    case "dollarization_composition": {
      const views: ViewSpec[] = [
        {
          id: "share",
          label: { tr: "DTH Payı (%)", en: "FX Deposit Share (%)" },
          rows: d,
          frequency: "monthly",
          unit: "%",
          series: [
            { key: "fx_share_total", label: { tr: "Toplam DTH Payı", en: "Total FX Share" }, color: FT_COLORS.claret, type: "line", unit: "%", width: 2.3 },
            { key: "fx_share_hh", label: { tr: "Gerçek Kişi DTH", en: "Household FX Share" }, color: FT_COLORS.oxford, type: "line", unit: "%", width: 2 },
            { key: "fx_share_corp", label: { tr: "Tüzel Kişi DTH", en: "Corporate FX Share" }, color: FT_COLORS.teal, type: "line", unit: "%", width: 2 },
          ],
        },
      ];
      if (sec?.kkm_history) {
        views.push({
          id: "kkm",
          label: { tr: "KKM Tarihsel (2021–2026)", en: "KKM History (2021–2026)" },
          rows: sec.kkm_history.data,
          frequency: "monthly",
          unit: "B$",
          series: [
            { key: "kkm_total_bn_usd", label: { tr: "Toplam KKM (Milyar $ Karş.)", en: "Total KKM (USD bn eq.)" }, color: FT_COLORS.claret, type: "line", area: true, unit: "B$", width: 2.2 },
            { key: "kkm_fx_bn_usd", label: { tr: "DDKKM (Milyar $)", en: "FX-Linked KKM (USD bn)" }, color: FT_COLORS.oxford, type: "line", unit: "B$", width: 1.8 },
          ],
        });
      }
      if (sec?.dth_weekly_flows) {
        views.push({
          id: "flow",
          label: { tr: "Haftalık DTH Akımı (M$)", en: "Weekly FX Flows (USD m)" },
          rows: sec.dth_weekly_flows.data,
          frequency: "weekly",
          unit: "M$",
          refLines: [{ value: 0, label: { tr: "0", en: "0" } }],
          series: [
            { key: "flow_total", label: { tr: "Haftalık Değişim (Parite Arınd.)", en: "Weekly Flow (Parity-Adj.)" }, color: FT_COLORS.muted, type: "bar", unit: "M$" },
            { key: "flow_total_4w", label: { tr: "4 Haftalık Toplam", en: "4-Week Rolling Sum" }, color: FT_COLORS.claret, type: "line", unit: "M$", width: 2 },
          ],
        });
      }
      return views;
    }

    case "reer_zscore":
      return [
        {
          id: "zscore",
          label: { tr: "Z-Skoru (1994+, σ)", en: "Z-Score (1994+, σ)" },
          rows: d,
          frequency: f,
          unit: "σ",
          refLines: chart.reference_lines,
          series: [
            { key: "z_cpi", label: { tr: "TÜFE Bazlı Z-Skoru", en: "CPI-Based Z-Score" }, color: FT_COLORS.claret, type: "line", unit: "σ", width: 2.3 },
            { key: "z_ppi", label: { tr: "ÜFE Bazlı Z-Skoru", en: "PPI-Based Z-Score" }, color: FT_COLORS.oxford, type: "line", unit: "σ", width: 1.9 },
          ],
        },
        {
          id: "index",
          label: { tr: "Endeks (2025=100)", en: "Index (2025=100)" },
          rows: d,
          frequency: f,
          unit: "idx",
          scaleY: true,
          refLines: [{ value: 100, label: { tr: "2025=100", en: "2025=100" } }],
          series: [
            { key: "reer_cpi", label: { tr: "TÜFE REER", en: "CPI REER" }, color: FT_COLORS.slate, type: "line", unit: "idx", width: 2.2 },
            { key: "reer_ppi", label: { tr: "ÜFE REER", en: "PPI REER" }, color: FT_COLORS.teal, type: "line", unit: "idx", width: 1.9 },
          ],
        },
      ];

    case "core_current_account_12m":
      return [
        {
          id: "r12",
          label: { tr: "12A Birikimli (B$)", en: "12M Rolling (USD bn)" },
          rows: d,
          frequency: f,
          unit: "B$",
          refLines: [{ value: 0, label: { tr: "Denge (0)", en: "Balance (0)" } }],
          series: [
            { key: "ca_total_12m", label: { tr: "Toplam Cari Denge", en: "Total Current Account" }, color: FT_COLORS.claret, type: "line", unit: "B$", width: 2.4 },
            { key: "ca_ex_gold_energy_12m", label: { tr: "Altın & Enerji Hariç", en: "Ex-Gold & Energy" }, color: FT_COLORS.oxford, type: "line", unit: "B$", width: 2.1 },
            { key: "ca_ex_energy_12m", label: { tr: "Enerji Hariç", en: "Ex-Energy" }, color: FT_COLORS.teal, type: "line", dashed: true, unit: "B$", width: 1.5 },
            { key: "ca_ex_gold_12m", label: { tr: "Altın Hariç", en: "Ex-Gold" }, color: FT_COLORS.muted, type: "line", dashed: true, unit: "B$", width: 1.5 },
          ],
        },
        {
          id: "monthly",
          label: { tr: "Aylık Denge (B$)", en: "Monthly Balance (USD bn)" },
          rows: d,
          frequency: f,
          unit: "B$",
          refLines: [{ value: 0, label: { tr: "0", en: "0" } }],
          series: [
            { key: "ca_total_m", label: { tr: "Aylık Toplam Cari", en: "Monthly Total CA" }, color: FT_COLORS.oxford, type: "bar", unit: "B$" },
            { key: "ca_ex_gold_energy_m", label: { tr: "Aylık Çekirdek Cari", en: "Monthly Core CA" }, color: FT_COLORS.claret, type: "line", unit: "B$", width: 2 },
          ],
        },
      ];

    case "supply_vs_demand_gap":
      return [
        {
          id: "z",
          label: { tr: "Z-Skoru Makası (σ)", en: "Z-Score Gap (σ)" },
          rows: d,
          frequency: f,
          unit: "σ",
          refLines: [{ value: 0, label: { tr: "Ort. (0σ)", en: "Mean (0σ)" } }],
          series: [
            { key: "card_yoy_z", label: { tr: "Reel Kart Harc. (YoY Z)", en: "Real Card Spend (YoY Z)" }, color: FT_COLORS.claret, type: "line", unit: "σ", width: 2.2 },
            { key: "kko_z", label: { tr: "KKO (MA, Z)", en: "CUR (SA, Z)" }, color: FT_COLORS.oxford, type: "line", unit: "σ", width: 1.9 },
            { key: "rkge_z", label: { tr: "RKGE (MA, Z)", en: "RSCI (SA, Z)" }, color: FT_COLORS.teal, type: "line", unit: "σ", width: 1.9 },
          ],
        },
        {
          id: "card",
          label: { tr: "Reel Kart Harcaması (YoY)", en: "Real Card Spend (YoY)" },
          rows: d,
          frequency: f,
          unit: "%",
          refLines: [{ value: 0, label: { tr: "0%", en: "0%" } }],
          series: [
            { key: "real_card_yoy", label: { tr: "Reel Kart Harcaması (YoY)", en: "Real Card Spend (YoY)" }, color: FT_COLORS.claret, type: "bar", unit: "%" },
          ],
        },
        {
          id: "surveys",
          label: { tr: "KKO & RKGE (Orijinal)", en: "CUR & RSCI (Native)" },
          rows: d,
          frequency: f,
          unit: "%",
          scaleY: true,
          dualY: { leftLabel: "KKO (%)", rightLabel: "RKGE (100)", rightUnit: "idx" },
          series: [
            { key: "kko_sa", label: { tr: "KKO (MA, %)", en: "CUR (SA, %)" }, color: FT_COLORS.oxford, type: "line", unit: "%", yAxisIndex: 0, width: 2.2 },
            { key: "rkge_sa", label: { tr: "RKGE (MA)", en: "RSCI (SA)" }, color: FT_COLORS.teal, type: "line", unit: "idx", yAxisIndex: 1, width: 2.2 },
          ],
        },
      ];

    case "gdp_growth_contributions":
      return [
        {
          id: "decomp",
          label: { tr: "Katkı Ayrıştırması (pp)", en: "Contributions (pp)" },
          rows: d,
          frequency: "quarterly",
          unit: "pp",
          refLines: [{ value: 0, label: { tr: "0%", en: "0%" } }],
          series: [
            { key: "priv_cons_pp", label: { tr: "Özel Tüketim", en: "Private Consumption" }, color: FT_COLORS.claret, type: "bar", stack: "gdp", unit: "pp" },
            { key: "gfcf_pp", label: { tr: "Yatırımlar (GFCF)", en: "Investment (GFCF)" }, color: FT_COLORS.oxford, type: "bar", stack: "gdp", unit: "pp" },
            { key: "gov_pp", label: { tr: "Kamu Tüketimi", en: "Gov. Consumption" }, color: FT_COLORS.teal, type: "bar", stack: "gdp", unit: "pp" },
            { key: "net_exports_pp", label: { tr: "Net İhracat", en: "Net Exports" }, color: FT_COLORS.amber, type: "bar", stack: "gdp", unit: "pp" },
            { key: "inv_resid_pp", label: { tr: "Stok + Zincir Farkı", en: "Inventories & Resid." }, color: FT_COLORS.muted, type: "bar", stack: "gdp", unit: "pp" },
            { key: "gdp_yoy", label: { tr: "GSYH Yıllık Büyüme", en: "Headline GDP YoY" }, color: FT_COLORS.ink, type: "line", unit: "%", width: 2.3 },
          ],
        },
      ];

    default:
      return [
        {
          id: "default",
          label: { tr: "Ana Seri", en: "Main Series" },
          rows: d,
          frequency: f,
          unit: chart.unit,
          series: chart.series_meta.map((s) => ({
            key: s.key,
            label: s.label,
            color: FT_COLORS[s.color_role],
            type: s.kind === "bar" ? "bar" : "line",
            unit: s.unit,
          })),
        },
      ];
  }
}

function filterByRange(rows: DataRow[], range: TimeRange): DataRow[] {
  if (range === "ALL" || rows.length === 0) return rows;
  const years = range === "3Y" ? 3 : range === "5Y" ? 5 : 10;
  const lastDate = new Date(rows[rows.length - 1].date + "T00:00:00Z");
  const cutoff = new Date(lastDate);
  cutoff.setUTCFullYear(cutoff.getUTCFullYear() - years);
  const cutoffStr = cutoff.toISOString().slice(0, 10);
  return rows.filter((r) => r.date >= cutoffStr);
}

function buildChartOption(
  view: ViewSpec,
  rows: DataRow[],
  locale: Locale
): echarts.EChartsOption {
  const xLabels = rows.map((r) =>
    formatPeriodDate(r.date, locale, view.frequency, r.quarter)
  );
  const dateStrs = rows.map((r) => r.date);

  const regimeAreas: unknown[] = [];
  if (view.regimes && dateStrs.length > 0) {
    view.regimes.forEach((reg, idx) => {
      const startIdx = dateStrs.findIndex((dt) => dt >= reg.start);
      let endIdx = -1;
      for (let i = dateStrs.length - 1; i >= 0; i--) {
        if (dateStrs[i] <= reg.end) {
          endIdx = i;
          break;
        }
      }
      if (startIdx >= 0 && endIdx > startIdx) {
        regimeAreas.push([
          {
            name: locale === "tr" ? reg.label_tr : reg.label_en,
            xAxis: xLabels[startIdx],
            itemStyle: {
              color: idx % 2 === 0 ? "rgba(153, 15, 61, 0.045)" : "rgba(15, 84, 153, 0.04)",
            },
          },
          { xAxis: xLabels[endIdx] },
        ]);
      }
    });
  }

  const refLinesData =
    view.refLines?.map((rl) => ({
      yAxis: rl.value,
      name: rl.label[locale],
      label: {
        show: true,
        position: "insideEndTop" as const,
        formatter: rl.label[locale],
        color: "#66605C",
        fontSize: 10,
      },
      lineStyle: {
        color: rl.value === 0 || rl.value === 100 ? "#5F5A54" : "#A7998C",
        width: rl.value === 0 || rl.value === 100 ? 1.2 : 1,
        type: rl.value === 0 || rl.value === 100 ? ("solid" as const) : ("dashed" as const),
      },
    })) ?? [];

  const unitBySeriesName = new Map<string, string>();
  view.series.forEach((s) => unitBySeriesName.set(s.label[locale], s.unit));

  const seriesList: echarts.SeriesOption[] = view.series.map((s, idx) => {
    const base: echarts.SeriesOption = {
      name: s.label[locale],
      type: s.type,
      data: rows.map((r) => {
        const val = r[s.key];
        return typeof val === "number" ? val : null;
      }),
      yAxisIndex: s.yAxisIndex ?? 0,
      itemStyle: { color: s.color },
    };

    if (s.type === "bar") {
      return {
        ...base,
        stack: s.stack,
        barMaxWidth: s.stack ? 24 : 14,
      };
    }

    return {
      ...base,
      showSymbol: false,
      symbolSize: 5,
      smooth: false,
      step: s.step,
      lineStyle: {
        color: s.color,
        width: s.width ?? 2,
        type: s.dashed ? "dashed" : "solid",
      },
      areaStyle: s.area
        ? { color: "rgba(153, 15, 61, 0.10)" }
        : undefined,
      markLine:
        idx === 0 && refLinesData.length > 0
          ? { symbol: "none", silent: true, data: refLinesData }
          : undefined,
      markArea:
        idx === 0 && regimeAreas.length > 0
          ? {
              silent: true,
              label: {
                show: true,
                position: "insideTop",
                color: "#66605C",
                fontSize: 9,
                distance: 4,
              },
              data: regimeAreas as never,
            }
          : undefined,
    };
  });

  const yAxes: echarts.YAXisComponentOption[] = view.dualY
    ? [
        {
          type: "value",
          name: view.dualY.leftLabel,
          nameTextStyle: { color: FT_COLORS.oxford, fontSize: 10 },
          scale: true,
          axisLabel: { color: FT_COLORS.oxford, fontSize: 10 },
          splitLine: { lineStyle: { color: "#E3D6C7", width: 1 } },
        },
        {
          type: "value",
          name: view.dualY.rightLabel,
          nameTextStyle: { color: FT_COLORS.teal, fontSize: 10 },
          scale: true,
          axisLabel: { color: FT_COLORS.teal, fontSize: 10 },
          splitLine: { show: false },
        },
      ]
    : [
        {
          type: "value",
          scale: Boolean(view.scaleY),
          axisLabel: {
            color: "#66605C",
            fontSize: 10,
            formatter: (v: number) =>
              view.unit === "%" ? `${v}%` : `${v}`,
          },
          splitLine: { lineStyle: { color: "#E3D6C7", width: 1 } },
        },
      ];

  return {
    animationDuration: 280,
    backgroundColor: "transparent",
    textStyle: { fontFamily: "var(--font-ft-sans), system-ui, sans-serif" },
    legend: {
      top: 0,
      left: 0,
      icon: "rect",
      itemWidth: 12,
      itemHeight: 3,
      itemGap: 14,
      textStyle: { color: "#33302E", fontSize: 10.5 },
    },
    grid: {
      left: 44,
      right: view.dualY ? 44 : 18,
      top: regimeAreas.length > 0 ? 44 : 34,
      bottom: 28,
    },
    tooltip: {
      trigger: "axis",
      backgroundColor: "#FFF8F2",
      borderColor: "#1D1D1B",
      borderWidth: 1,
      padding: [8, 10],
      textStyle: { color: "#1D1D1B", fontSize: 11 },
      axisPointer: {
        type: "line",
        lineStyle: { color: "#8C827A", width: 1, type: "dashed" },
      },
      formatter: (params: unknown) => {
        if (!Array.isArray(params) || params.length === 0) return "";
        const items = params as TooltipItem[];
        const title = items[0].axisValueLabel ?? "";
        const lines = items.map((p) => {
          const nm = p.seriesName ?? "";
          const u = unitBySeriesName.get(nm) ?? view.unit;
          const v =
            typeof p.value === "number" ? formatUnitValue(p.value, u, locale) : "—";
          return `<div style="display:flex;justify-content:space-between;gap:14px;margin-top:2px;">
            <span><span style="display:inline-block;width:7px;height:7px;background:${p.color ?? "#1D1D1B"};margin-right:6px;"></span>${nm}</span>
            <strong style="font-variant-numeric:tabular-nums;">${v}</strong>
          </div>`;
        });
        return `<div style="font-weight:700;border-bottom:1px solid #CEC2B7;padding-bottom:3px;margin-bottom:3px;">${title}</div>${lines.join("")}`;
      },
    },
    xAxis: {
      type: "category",
      data: xLabels,
      boundaryGap: view.series.some((s) => s.type === "bar"),
      axisLine: { lineStyle: { color: "#1D1D1B", width: 1 } },
      axisTick: { lineStyle: { color: "#66605C" } },
      axisLabel: { color: "#66605C", fontSize: 10, hideOverlap: true },
    },
    yAxis: yAxes,
    series: seriesList,
  };
}

export function InteractiveChart({
  chart,
  moduleTitle,
}: {
  chart: ChartPayload;
  moduleTitle: LocalizedText;
}) {
  const { locale } = useLocale();
  const views = useMemo(() => getViews(chart), [chart]);
  const [viewId, setViewId] = useState<string>(views[0].id);
  const [range, setRange] = useState<TimeRange>(
    chart.frequency === "weekly" ? "ALL" : "10Y"
  );

  const activeView = views.find((v) => v.id === viewId) ?? views[0];
  const filteredRows = useMemo(
    () => filterByRange(activeView.rows, range),
    [activeView.rows, range]
  );
  const option = useMemo(
    () => buildChartOption(activeView, filteredRows, locale),
    [activeView, filteredRows, locale]
  );

  const latestRows = useMemo(
    () => [...filteredRows].reverse().slice(0, 12),
    [filteredRows]
  );

  const handleDownloadCsv = () => {
    const cols = [
      { key: "date", label: locale === "tr" ? "Tarih" : "Date" },
      ...activeView.series.map((s) => ({ key: s.key, label: s.label[locale] })),
    ];
    exportRowsToCsv(`${chart.slug}-${activeView.id}.csv`, activeView.rows, cols);
  };

  const kpis = chart.kpis.filter(Boolean);
  const ranges: TimeRange[] = ["3Y", "5Y", "10Y", "ALL"];

  return (
    <main className="mx-auto max-w-7xl px-4 py-4 sm:px-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Link
          href="/"
          className="inline-flex items-center gap-1 text-[11px] font-medium uppercase tracking-[0.1em] text-ft-muted hover:text-ft-claret"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          {locale === "tr" ? "Tüm Göstergeler" : "All Indicators"}
        </Link>
        <span className="text-[10px] font-semibold uppercase tracking-[0.14em] text-ft-claret">
          {moduleTitle[locale]}
        </span>
      </div>

      <header className="mt-2 flex flex-col justify-between gap-4 border-t-2 border-ft-ink border-b border-b-ft-rule py-3 lg:flex-row lg:items-end">
        <div className="max-w-2xl">
          <h1 className="font-serif text-xl font-bold leading-tight text-ft-ink sm:text-2xl">
            {chart.title[locale]}
          </h1>
          <p className="mt-1 text-xs text-ft-muted">{chart.subtitle[locale]}</p>
        </div>

        <div className="grid grid-cols-3 gap-4">
          {kpis.map((kpi, idx) =>
            kpi ? (
              <div
                key={kpi.key}
                className="border-l-2 border-ft-rule pl-2.5"
                style={idx === 0 ? { borderLeftColor: FT_COLORS.claret } : undefined}
              >
                <div className="truncate text-[9.5px] font-semibold uppercase tracking-[0.06em] text-ft-muted">
                  {kpi.label[locale]}
                </div>
                <div className="font-mono text-lg font-semibold leading-tight text-ft-ink tabular-nums sm:text-xl">
                  {formatUnitValue(kpi.value, kpi.unit, locale)}
                </div>
                <div className="flex items-center gap-1.5 font-mono text-[10px] text-ft-muted tabular-nums">
                  <span>{formatDelta(kpi.delta, kpi.delta_unit, locale)}</span>
                  <span>·</span>
                  <span>{formatPeriodDate(kpi.date, locale, chart.frequency)}</span>
                </div>
              </div>
            ) : null
          )}
        </div>
      </header>

      <section className="mt-4 border border-ft-rule bg-ft-card p-3.5 sm:p-4">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2 border-b border-ft-rule pb-2.5">
          <div className="flex flex-wrap gap-1.5">
            {views.map((v) => (
              <button
                key={v.id}
                type="button"
                onClick={() => setViewId(v.id)}
                className={`border px-2.5 py-1 text-[11px] font-medium transition-colors ${
                  activeView.id === v.id
                    ? "border-ft-claret bg-ft-claret text-white"
                    : "border-ft-rule bg-ft-paper text-ft-ink hover:border-ft-ink"
                }`}
              >
                {v.label[locale]}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-1.5">
            <div className="flex border border-ft-rule bg-ft-paper">
              {ranges.map((r) => (
                <button
                  key={r}
                  type="button"
                  onClick={() => setRange(r)}
                  className={`px-2 py-0.5 text-[10.5px] font-semibold transition-colors ${
                    range === r
                      ? "bg-ft-ink text-ft-paper"
                      : "text-ft-muted hover:text-ft-ink"
                  }`}
                >
                  {r === "ALL" ? (locale === "tr" ? "Tümü" : "All") : r}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={handleDownloadCsv}
              className="inline-flex items-center gap-1 border border-ft-rule bg-ft-paper px-2 py-0.5 text-[10.5px] font-semibold text-ft-ink transition-colors hover:border-ft-ink"
            >
              <Download className="h-3 w-3" />
              CSV
            </button>
          </div>
        </div>

        <ChartCanvas option={option} height={340} />

        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-ft-rule pt-2 text-[10.5px] text-ft-muted">
          <span>
            {locale === "tr" ? "Kaynak" : "Source"}: {chart.source[locale]} ·{" "}
            {locale === "tr" ? "Son gözlem" : "Latest"}:{" "}
            {formatPeriodDate(
              activeView.rows[activeView.rows.length - 1]?.date ?? chart.latest_date,
              locale,
              activeView.frequency,
              activeView.rows[activeView.rows.length - 1]?.quarter
            )}
          </span>
          <span className="font-mono">
            {chart.series_meta
              .map((s) => s.code)
              .filter((c) => c !== "DERIVED" && c !== "RESID")
              .slice(0, 4)
              .join(" · ")}
          </span>
        </div>
      </section>

      
      <ChartEditorialGuide chartId={chart.id} />

      <section className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-3">
        <div className="lg:col-span-1">
          <h2 className="border-t-2 border-ft-ink pt-1.5 font-serif text-base font-bold text-ft-ink">
            {locale === "tr" ? "Metodoloji ve Notlar" : "Methodology & Notes"}
          </h2>
          <p className="mt-2 text-xs leading-relaxed text-ft-ink/90">
            {chart.methodology[locale]}
          </p>

          {chart.stats && (
            <div className="mt-3 border border-ft-rule bg-ft-tint/60 p-2.5 font-mono text-[11px]">
              <div className="font-sans text-[9.5px] font-semibold uppercase tracking-[0.08em] text-ft-muted">
                {locale === "tr" ? "Örneklem İstatistikleri" : "Sample Statistics"}
              </div>
              <div className="mt-1.5 space-y-0.5 tabular-nums">
                <div>
                  {locale === "tr" ? "Dönem" : "Sample"}: {chart.stats.sample_start.slice(0, 7)} –{" "}
                  {chart.stats.sample_end.slice(0, 7)}
                </div>
                <div>
                  {locale === "tr" ? "TÜFE Ort. / SS" : "CPI Mean / SD"}:{" "}
                  {formatNum(chart.stats.cpi_mean, locale)} / {formatNum(chart.stats.cpi_sd, locale)}
                </div>
                <div>
                  {locale === "tr" ? "ÜFE Ort. / SS" : "PPI Mean / SD"}:{" "}
                  {formatNum(chart.stats.ppi_mean, locale)} / {formatNum(chart.stats.ppi_sd, locale)}
                </div>
              </div>
            </div>
          )}
        </div>

        <div className="lg:col-span-2">
          <h2 className="border-t-2 border-ft-ink pt-1.5 font-serif text-base font-bold text-ft-ink">
            {locale === "tr" ? "Son 12 Gözlem" : "Latest 12 Observations"}
          </h2>
          <div className="mt-2 overflow-x-auto border border-ft-rule bg-ft-card">
            <table className="w-full text-left text-[11px]">
              <thead className="border-b border-ft-ink bg-ft-tint text-[9.5px] font-semibold uppercase tracking-[0.06em] text-ft-muted">
                <tr>
                  <th className="px-2.5 py-1.5">{locale === "tr" ? "Dönem" : "Period"}</th>
                  {activeView.series.map((s) => (
                    <th key={s.key} className="px-2.5 py-1.5 text-right">
                      {s.label[locale]}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-ft-rule/70 font-mono tabular-nums">
                {latestRows.map((row) => (
                  <tr key={row.date} className="hover:bg-ft-tint/40">
                    <td className="whitespace-nowrap px-2.5 py-1.5 text-ft-ink">
                      {formatPeriodDate(
                        row.date,
                        locale,
                        activeView.frequency,
                        row.quarter
                      )}
                    </td>
                    {activeView.series.map((s) => (
                      <td key={s.key} className="whitespace-nowrap px-2.5 py-1.5 text-right text-ft-ink">
                        {formatUnitValue(
                          typeof row[s.key] === "number" ? (row[s.key] as number) : null,
                          s.unit,
                          locale
                        )}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </section>
    </main>
  );
}