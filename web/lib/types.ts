export type Locale = "tr" | "en";

export interface LocalizedText {
  tr: string;
  en: string;
}

export type ColorRole =
  | "claret"
  | "oxford"
  | "teal"
  | "slate"
  | "amber"
  | "muted"
  | "ink";

export interface KpiItem {
  key: string;
  label: LocalizedText;
  value: number;
  unit: string;
  date: string;
  delta: number | null;
  delta_unit: string;
}

export interface SeriesMeta {
  key: string;
  label: LocalizedText;
  unit: string;
  code: string;
  kind: "line" | "step" | "dashed" | "bar" | "area" | "stack";
  color_role: ColorRole;
}

export interface RegimeBand {
  id: string;
  start: string;
  end: string;
  label_tr: string;
  label_en: string;
}

export interface RefLine {
  value: number;
  label: LocalizedText;
}

export interface DataRow {
  date: string;
  quarter?: string;
  [key: string]: string | number | null | undefined;
}

export interface SecondaryBlock {
  title: LocalizedText;
  frequency?: string;
  unit: string;
  data: DataRow[];
}

export interface ReerStats {
  sample_start: string;
  sample_end: string;
  cpi_mean: number;
  cpi_sd: number;
  ppi_mean: number;
  ppi_sd: number;
}

export interface ChartPayload {
  id: string;
  slug: string;
  module: string;
  title: LocalizedText;
  subtitle: LocalizedText;
  methodology: LocalizedText;
  source: LocalizedText;
  unit: string;
  frequency: "monthly" | "weekly" | "quarterly";
  latest_date: string;
  series_meta: SeriesMeta[];
  kpis: (KpiItem | null)[];
  regimes?: RegimeBand[];
  reference_lines?: RefLine[];
  stats?: ReerStats;
  data: DataRow[];
  secondary?: Record<string, SecondaryBlock>;
}

export interface LivePoint {
  date: string;
  value: number;
}

export interface ManifestChartEntry {
  id: string;
  slug: string;
  module: string;
  title: LocalizedText;
  subtitle: LocalizedText;
  unit: string;
  frequency: "monthly" | "weekly" | "quarterly";
  latest_date: string;
  file: string;
  kpis: (KpiItem | null)[];
}

export interface Manifest {
  project: {
    id: string;
    name: LocalizedText;
    source: LocalizedText;
    default_locale: Locale;
    locales: Locale[];
  };
  built_at: string;
  as_of_date: string;
  live_snapshot: {
    wafc: LivePoint;
    corridor_bid: LivePoint;
    corridor_ask: LivePoint;
    tlref: LivePoint;
    deposit_try_3m: LivePoint;
    deposit_try_total: LivePoint;
    usdtry: LivePoint;
  };
  modules: {
    id: string;
    order: number;
    title: LocalizedText;
  }[];
  charts: ManifestChartEntry[];
}