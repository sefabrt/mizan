import type { ColorRole, DataRow, Locale } from "./types";

export const FT_COLORS: Record<ColorRole, string> = {
  claret: "#990F3D",
  oxford: "#0F5499",
  teal: "#0D7680",
  slate: "#4E5D6C",
  amber: "#B86B11",
  muted: "#8C827A",
  ink: "#1D1D1B",
};

export function formatNum(
  value: number | null | undefined,
  locale: Locale,
  decimals = 2
): string {
  if (value === null || value === undefined || Number.isNaN(value)) return "—";
  return new Intl.NumberFormat(locale === "tr" ? "tr-TR" : "en-US", {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  }).format(value);
}

export function formatUnitValue(
  value: number | null | undefined,
  unit: string,
  locale: Locale
): string {
  if (value === null || value === undefined || Number.isNaN(value)) return "—";
  const dec = Math.abs(value) >= 1000 ? 0 : 2;
  const n = formatNum(value, locale, dec);
  if (unit === "%") return `${n}%`;
  if (unit === "pp" || unit === "puan") return `${n} pp`;
  if (unit === "σ") return `${value > 0 ? "+" : ""}${n} σ`;
  if (unit === "B$" || unit === "USD bn") {
    return locale === "tr" ? `${n} Mr$` : `$${n}bn`;
  }
  if (unit === "M$" || unit === "USD mn") {
    return locale === "tr" ? `${n} M$` : `$${n}m`;
  }
  if (unit === "idx") return n;
  return `${n} ${unit}`;
}

export function formatDelta(
  delta: number | null | undefined,
  unit: string,
  locale: Locale
): string {
  if (delta === null || delta === undefined || Number.isNaN(delta)) return "";
  const sign = delta > 0 ? "+" : "";
  const num = `${sign}${formatNum(delta, locale, Math.abs(delta) >= 100 ? 0 : 2)}`;
  if (unit === "pp" || unit === "puan") return `${num} pp`;
  if (unit === "σ") return `${num} σ`;
  if (unit === "B$" || unit === "USD bn") {
    return locale === "tr" ? `${num} Mr$` : `${num}bn`;
  }
  if (unit === "M$" || unit === "USD mn") {
    return locale === "tr" ? `${num} M$` : `${num}m`;
  }
  return num;
}

const MONTHS_TR = [
  "Oca", "Şub", "Mar", "Nis", "May", "Haz",
  "Tem", "Ağu", "Eyl", "Eki", "Kas", "Ara",
];
const MONTHS_EN = [
  "Jan", "Feb", "Mar", "Apr", "May", "Jun",
  "Jul", "Aug", "Sep", "Oct", "Nov", "Dec",
];

export function formatPeriodDate(
  dateStr: string,
  locale: Locale,
  frequency: string,
  quarter?: string
): string {
  if (frequency === "quarterly" && quarter) {
    return locale === "tr" ? quarter.replace("-Q", " Ç") : quarter.replace("-Q", " Q");
  }
  const parts = dateStr.split("-");
  if (parts.length !== 3) return dateStr;
  const yr = parts[0];
  const mo = Number(parts[1]) - 1;
  const day = Number(parts[2]);
  const mName = (locale === "tr" ? MONTHS_TR : MONTHS_EN)[mo] ?? parts[1];
  if (frequency === "weekly" || frequency === "daily" || frequency === "business") {
    return locale === "tr" ? `${day} ${mName} ${yr}` : `${mName} ${day}, ${yr}`;
  }
  return `${mName} ${yr}`;
}

export function exportRowsToCsv(
  filename: string,
  rows: DataRow[],
  columns: { key: string; label: string }[]
): void {
  const esc = (v: string | number | null | undefined) => {
    if (v === null || v === undefined) return "";
    const s = String(v);
    if (s.includes(",") || s.includes('"') || s.includes("\n")) {
      return `"${s.replace(/"/g, '""')}"`;
    }
    return s;
  };
  const header = columns.map((c) => esc(c.label)).join(",");
  const body = rows.map((r) => columns.map((c) => esc(r[c.key])).join(","));
  const csv = "\uFEFF" + [header, ...body].join("\r\n");
  const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}