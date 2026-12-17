# ==============================================================================
# 03_export_json.R
# Amaç: pipeline/tmp/processed/mizan_bundle.rds ve pipeline/catalog.yaml
#       dosyalarından data/latest/*.json (10 grafik + manifest.json) ve
#       tarihli data/vintages/YYYY-MM-DD.json arşiv özetini üretmek.
# ==============================================================================

required_pkgs <- c("jsonlite", "yaml", "dplyr")
missing_pkgs <- required_pkgs[!vapply(required_pkgs, requireNamespace, logical(1), quietly = TRUE)]
if (length(missing_pkgs) > 0) {
  stop("Eksik paket: ", paste(missing_pkgs, collapse = ", "), call. = FALSE)
}

suppressPackageStartupMessages({
  library(jsonlite)
  library(yaml)
  library(dplyr)
})

bundle_path <- "pipeline/tmp/processed/mizan_bundle.rds"
if (!file.exists(bundle_path)) {
  stop("İşlenmiş veri paketi yok. Önce pipeline/02_transform.R çalıştır.", call. = FALSE)
}

bundle  <- readRDS(bundle_path)
cat_cfg <- yaml::read_yaml("pipeline/catalog.yaml")

latest_dir  <- "data/latest"
vintage_dir <- "data/vintages"
dir.create(latest_dir,  recursive = TRUE, showWarnings = FALSE)
dir.create(vintage_dir, recursive = TRUE, showWarnings = FALSE)

write_json_utf8 <- function(obj, path, pretty = FALSE) {
  txt <- jsonlite::toJSON(
    obj,
    dataframe  = "rows",
    auto_unbox = TRUE,
    na         = "null",
    digits     = NA,
    pretty     = pretty
  )
  writeLines(enc2utf8(as.character(txt)), path, useBytes = TRUE)
}

prep_df <- function(df) {
  if ("date" %in% names(df)) df$date <- as.character(df$date)
  df
}

# Son iki geçerli gözlemden KPI ve değişim (delta) çıkar
make_kpi <- function(df, col, label_tr, label_en, unit, delta_unit = "puan") {
  sub <- df[!is.na(df[[col]]), c("date", col)]
  if (nrow(sub) == 0) return(NULL)
  last_val <- as.numeric(sub[[col]][nrow(sub)])
  last_dt  <- as.character(sub$date[nrow(sub)])
  delta    <- if (nrow(sub) >= 2) round(last_val - as.numeric(sub[[col]][nrow(sub) - 1L]), 2) else NA_real_
  list(
    key        = col,
    label      = list(tr = label_tr, en = label_en),
    value      = round(last_val, 2),
    unit       = unit,
    date       = last_dt,
    delta      = if (is.na(delta)) NULL else delta,
    delta_unit = delta_unit
  )
}

smeta <- function(key, label_tr, label_en, unit, code, kind = "line", color_role = "primary") {
  list(
    key        = key,
    label      = list(tr = label_tr, en = label_en),
    unit       = unit,
    code       = code,
    kind       = kind,
    color_role = color_role
  )
}

src_obj <- list(tr = "TCMB EVDS3", en = "CBRT EVDS3")
meta    <- bundle$meta

charts_payload <- list(
  # 1
  list(
    id = "policy_rate_vs_cpi",
    slug = "policy-rate-vs-cpi",
    module = "monetary_policy",
    title = list(
      tr = "Politika Faizi, AOFM ve Yıllık Enflasyon",
      en = "Policy Rate, WAFC and Annual Inflation"
    ),
    subtitle = list(
      tr = "%, aylık (AOFM aylık ortalama; koridor ay sonu) — 2025=100 bazlı TÜFE",
      en = "%, monthly (WAFC avg.; corridor EOM) — 2025=100 base CPI"
    ),
    methodology = list(
      tr = "1 haftalık repo politika faizi (BIS/TCMB ay sonu), AOFM aylık aritmetik ortalaması ve gecelik borçlanma–borç verme koridoru ay sonu değerleri, 2025=100 bazlı yıllık TÜFE ile aynı eksende hizalanmıştır. Gölgeli bantlar başlıca para politikası dönemlerini gösterir.",
      en = "The 1-week repo policy rate (end-of-month), monthly average WAFC, and end-of-month overnight corridor bounds are aligned with annual headline CPI (2025=100 base). Shaded bands denote major monetary policy regimes."
    ),
    source = src_obj,
    unit = "%",
    frequency = "monthly",
    latest_date = as.character(max(bundle$c01$date)),
    series_meta = list(
      smeta("policy_rate",  "Politika Faizi (1H Repo)", "Policy Rate (1W Repo)", "%", "TP.BISPOLFAIZ.TUR", "step", "claret"),
      smeta("wafc",         "AOFM", "WAFC", "%", "TP.APIFON4", "line", "oxford"),
      smeta("cpi_yoy",      "Yıllık TÜFE", "Headline CPI (YoY)", "%", "TP.TUKFIY2025.GENEL", "line", "slate"),
      smeta("corridor_bid", "Gecelik Borçlanma", "O/N Borrowing", "%", "TP.PY.P01.ON", "dashed", "muted"),
      smeta("corridor_ask", "Gecelik Borç Verme", "O/N Lending", "%", "TP.PY.P02.ON", "dashed", "muted")
    ),
    kpis = list(
      make_kpi(bundle$c01, "policy_rate", "Politika Faizi", "Policy Rate", "%", "pp"),
      make_kpi(bundle$c01, "wafc", "AOFM (Aylık Ort.)", "WAFC (Monthly Avg.)", "%", "pp"),
      make_kpi(bundle$c01, "cpi_yoy", "Yıllık TÜFE", "Annual CPI", "%", "pp")
    ),
    regimes = meta$regimes,
    data = prep_df(bundle$c01)
  ),

  # 2
  list(
    id = "real_rates_spread",
    slug = "real-rates-and-deposit-spread",
    module = "monetary_policy",
    title = list(
      tr = "Ex-Post ve Ex-Ante Reel Faiz ile TL Mevduat Getirisi",
      en = "Ex-Post & Ex-Ante Real Policy Rate vs. TRY Deposit Rate"
    ),
    subtitle = list(
      tr = "%, kesin Fisher denklemiyle hesaplanmış yıllık reel getiri",
      en = "%, annual real return via exact Fisher equation"
    ),
    methodology = list(
      tr = "Yüksek enflasyon rejimlerinde sapmayı önlemek için tüm reel faizler kesin Fisher denklemi [(1+i)/(1+π)−1]×100 ile hesaplanmıştır. Ex-post seride gerçekleşen yıllık TÜFE, ex-ante serilerde TCMB Sektörel Enflasyon Beklentileri içindeki 12 ay sonrası piyasa katılımcıları beklentisi (2015+) kullanılmıştır.",
      en = "All real rates use the exact Fisher equation [(1+i)/(1+π)−1]×100 to avoid high-inflation approximation bias. Ex-post uses realized YoY CPI; ex-ante uses the 12-month-ahead market participants' inflation expectation (2015+)."
    ),
    source = src_obj,
    unit = "%",
    frequency = "monthly",
    latest_date = as.character(max(bundle$c02$date)),
    series_meta = list(
      smeta("real_policy_ex_ante",  "Ex-Ante Reel Politika Faizi", "Ex-Ante Real Policy Rate", "%", "DERIVED", "line", "claret"),
      smeta("real_policy_ex_post",  "Ex-Post Reel Politika Faizi", "Ex-Post Real Policy Rate", "%", "DERIVED", "line", "slate"),
      smeta("real_deposit_ex_ante", "Ex-Ante Reel TL Mevduat (1–3A)", "Ex-Ante Real TRY Deposit (≤3M)", "%", "TP.TRY.MT02", "line", "oxford"),
      smeta("exp_market",           "Piyasa 12A Beklenti", "Market 12M Exp.", "%", "TP.ENFBEK.PKA12ENF", "dashed", "teal"),
      smeta("exp_real",             "Reel Sektör 12A Beklenti", "Real Sector 12M Exp.", "%", "TP.ENFBEK.IYA12ENF", "dashed", "amber"),
      smeta("exp_hh",               "Hanehalkı 12A Beklenti", "Household 12M Exp.", "%", "TP.ENFBEK.HBA12ENF", "dashed", "muted")
    ),
    kpis = list(
      make_kpi(bundle$c02, "real_policy_ex_ante", "Ex-Ante Reel Faiz", "Ex-Ante Real Rate", "%", "pp"),
      make_kpi(bundle$c02, "real_policy_ex_post", "Ex-Post Reel Faiz", "Ex-Post Real Rate", "%", "pp"),
      make_kpi(bundle$c02, "real_deposit_ex_ante", "Reel Mevduat (≤3A)", "Real Deposit (≤3M)", "%", "pp")
    ),
    reference_lines = list(list(value = 0, label = list(tr = "Nötr (0%)", en = "Neutral (0%)"))),
    data = prep_df(bundle$c02)
  ),

  # 3
  list(
    id = "cpi_yoy_vs_sa_mom",
    slug = "cpi-headline-vs-underlying-trend",
    module = "inflation",
    title = list(
      tr = "Yıllık Manşet TÜFE ve Aylık Ana Eğilim",
      en = "Headline YoY CPI vs. Seasonally Adjusted Monthly Trend"
    ),
    subtitle = list(
      tr = "%, 2025=100 bazlı — mevsimsellikten arındırılmış aylık ve 3A yıllıklandırılmış ivme",
      en = "%, 2025=100 base — seasonally adjusted MoM and 3M annualized trend"
    ),
    methodology = list(
      tr = "Mevsim etkisinden arındırılmış (MA) seriler doğrudan TCMB EVDS3 (bie_tukfiyarnd, 2025=100) üzerinden alınmıştır. 3 aylık yıllıklandırılmış ana eğilim [(I_t / I_{t-3})^4 − 1]×100 formülüyle hesaplanır.",
      en = "Seasonally adjusted (SA) series come directly from CBRT EVDS3 (bie_tukfiyarnd, 2025=100). The 3-month annualized underlying trend is computed as [(I_t / I_{t-3})^4 − 1]×100."
    ),
    source = src_obj,
    unit = "%",
    frequency = "monthly",
    latest_date = as.character(max(bundle$c03$date)),
    series_meta = list(
      smeta("cpi_yoy",       "Yıllık Manşet TÜFE", "Headline CPI (YoY)", "%", "TP.TUKFIY2025.GENEL", "line", "slate"),
      smeta("cpi_sa_mom",    "Aylık TÜFE (MA)", "CPI MoM (SA)", "%", "TP.TUKFIYARND.OKTG01", "bar", "oxford"),
      smeta("core_b_sa_mom", "Çekirdek B (MA, Aylık)", "Core B MoM (SA)", "%", "TP.TUKFIYARND.OKTG03", "line", "teal"),
      smeta("core_c_sa_mom", "Çekirdek C (MA, Aylık)", "Core C MoM (SA)", "%", "TP.TUKFIYARND.OKTG04", "line", "claret"),
      smeta("cpi_sa_3m_ann", "3A Yıllıklandırılmış (MA)", "3M Annualized (SA)", "%", "DERIVED", "line", "amber")
    ),
    kpis = list(
      make_kpi(bundle$c03, "cpi_yoy", "Yıllık TÜFE", "Headline YoY", "%", "pp"),
      make_kpi(bundle$c03, "cpi_sa_mom", "Aylık TÜFE (MA)", "CPI MoM (SA)", "%", "pp"),
      make_kpi(bundle$c03, "cpi_sa_3m_ann", "3A Yıllıkland. İvme", "3M Ann. Trend", "%", "pp")
    ),
    data = prep_df(bundle$c03)
  ),

  # 4
  list(
    id = "goods_vs_services_inflation",
    slug = "goods-vs-services-core-inflation",
    module = "inflation",
    title = list(
      tr = "Mal – Hizmet Enflasyonu Makası ve Çekirdek Ayrışma",
      en = "Goods vs. Services Inflation Spread and Core Measures"
    ),
    subtitle = list(
      tr = "%, yıllık değişim (2025=100 bazlı) ve Hizmet − Mal makası (yüzde puan)",
      en = "%, year-on-year change (2025=100 base) and Services − Goods spread (pp)"
    ),
    methodology = list(
      tr = "Özel kapsamlı TÜFE alt kırılımlarından (bie_oktug2025) yıllık değişimler üretilmiştir. Makas = Hizmet (YoY) − Mallar (YoY); pozitif değer hizmet enflasyonundaki katılığı gösterir.",
      en = "Year-on-year rates derived from special CPI aggregates (bie_oktug2025). Spread = Services (YoY) − Goods (YoY); positive values reflect services inflation stickiness."
    ),
    source = src_obj,
    unit = "%",
    frequency = "monthly",
    latest_date = as.character(max(bundle$c04$date)),
    series_meta = list(
      smeta("services_yoy",     "Hizmet", "Services", "%", "TP.FE25.OKTG23", "line", "claret"),
      smeta("goods_yoy",        "Mallar", "Goods", "%", "TP.FE25.OKTG08", "line", "oxford"),
      smeta("rent_yoy",         "Kira", "Rent", "%", "TP.FE25.OKTG24", "dashed", "amber"),
      smeta("core_b_yoy",       "Çekirdek B", "Core B", "%", "TP.FE25.OKTG03", "line", "teal"),
      smeta("core_c_yoy",       "Çekirdek C", "Core C", "%", "TP.FE25.OKTG04", "line", "slate"),
      smeta("spread_svc_goods", "Hizmet − Mal Makası", "Services − Goods Spread", "pp", "DERIVED", "area", "muted")
    ),
    kpis = list(
      make_kpi(bundle$c04, "services_yoy", "Hizmet (YoY)", "Services (YoY)", "%", "pp"),
      make_kpi(bundle$c04, "goods_yoy", "Mallar (YoY)", "Goods (YoY)", "%", "pp"),
      make_kpi(bundle$c04, "spread_svc_goods", "Hizmet − Mal", "Services − Goods", "pp", "pp")
    ),
    data = prep_df(bundle$c04)
  ),

  # 5
  list(
    id = "credit_growth",
    slug = "credit-growth-dynamics",
    module = "credit_dollarization",
    title = list(
      tr = "Kredi Büyüme Dinamikleri (Reel Yıllık ve 13 Haftalık İvme)",
      en = "Credit Growth Dynamics (Real YoY & 13-Week Momentum)"
    ),
    subtitle = list(
      tr = "Uzun tarihçe: TÜFE ile reelleştirilmiş yıllık büyüme (%); ek görünüm: 13H yıllıklandırılmış nominal ivme",
      en = "Long history: CPI-deflated YoY growth (%); companion view: 13W annualized nominal momentum"
    ),
    methodology = list(
      tr = "Ana grafikte aylık yurt içi kredi hacmi (bie_krehacbs) TÜFE (2025=100) ile Fisher denklemi kullanılarak reelleştirilmiştir. Şirket ve hanehalkı alt kırılımları mevduat bankalarını kapsar. İkincil sekmedeki haftalık 13H yıllıklandırılmış seri [(x_t/x_{t-13})^4−1]×100 Haziran 2024 sonrası (bie_hpbitablo6) verisidir; ticari YP kalemi TL karşılığıdır (resmî kur sepetinden arındırılmış seri değildir).",
      en = "The primary chart shows monthly domestic credit volumes (bie_krehacbs) deflated by YoY CPI (2025=100) via the Fisher equation. Corporate and household breakdowns cover deposit banks. The companion weekly 13W annualized momentum [(x_t/x_{t-13})^4−1]×100 starts in June 2024 (bie_hpbitablo6); FX commercial loans are in TRY equivalent (not officially basket-adjusted)."
    ),
    source = src_obj,
    unit = "%",
    frequency = "monthly",
    latest_date = as.character(max(bundle$c05_monthly$date)),
    series_meta = list(
      smeta("total_real_yoy", "Toplam Yurt İçi Kredi (Reel)", "Total Domestic Credit (Real)", "%", "TP.KREHACBS.A1", "line", "claret"),
      smeta("corp_real_yoy",  "Şirketler (Mevduat B., Reel)", "Corporate (Deposit B., Real)", "%", "TP.KREHACBS.A8", "line", "oxford"),
      smeta("hh_real_yoy",    "Hanehalkı (Mevduat B., Reel)", "Household (Deposit B., Real)", "%", "TP.KREHACBS.A9", "line", "teal")
    ),
    kpis = list(
      make_kpi(bundle$c05_monthly, "total_real_yoy", "Reel Kredi (YoY)", "Real Credit (YoY)", "%", "pp"),
      make_kpi(bundle$c05_weekly,  "total_13w_ann",  "13H Nominal İvme", "13W Nom. Momentum", "%", "pp"),
      make_kpi(bundle$c05_weekly,  "cons_13w_ann",   "Tüketici (13H)",   "Consumer (13W)", "%", "pp")
    ),
    reference_lines = list(list(value = 0, label = list(tr = "Reel Sıfır (0%)", en = "Zero Real (0%)"))),
    data = prep_df(bundle$c05_monthly),
    secondary = list(
      weekly_momentum = list(
        title = list(tr = "Haftalık 13H Yıllıklandırılmış İvme (Nominal)", en = "Weekly 13W Annualized Momentum (Nominal)"),
        frequency = "weekly",
        unit = "%",
        data = prep_df(bundle$c05_weekly)
      )
    )
  ),

  # 6
  list(
    id = "dollarization_composition",
    slug = "deposit-dollarization-composition",
    module = "credit_dollarization",
    title = list(
      tr = "Mevduat Kompozisyonu ve Dolarizasyon (Gerçek vs. Tüzel)",
      en = "Deposit Composition & Dollarization (Household vs. Corporate)"
    ),
    subtitle = list(
      tr = "%, mevduat bankaları yurt içi TL+YP mevduatı içinde DTH payı (ek: KKM 2021–2026 ve haftalık DTH akımı)",
      en = "%, FX deposit share inside domestic TRY+FX deposits (companion: KKM 2021–2026 & weekly FX flows)"
    ),
    methodology = list(
      tr = "Aylık dolarizasyon oranı bie_kmmbkmv (mevduat bankaları, kıymetli maden hariç, TL karşılığı bin TL) üzerinden gerçek kişi (E040/E050) ve mali olmayan şirket / tüzel kişi (E034/E051) ayrımıyla hesaplanmıştır. KKM stoku (bie_kkm) Ağustos 2025'te yeni açılışların durdurulması sonrası Temmuz 2026'da sıfırlandığından tarihsel referans olarak ayrı seride tutulmuştur. İkincil haftalık seri parite etkisinden arındırılmış DTH değişimidir (milyon USD).",
      en = "Monthly dollarization ratios are derived from bie_kmmbkmv (deposit banks, TRY equivalent thousand TL) separately for households (E040/E050) and corporates (E034/E051). KKM stock (bie_kkm) wound down to zero by July 2026 and is displayed as a historical companion series. Companion weekly flows show parity-adjusted FX deposit changes (USD million)."
    ),
    source = src_obj,
    unit = "%",
    frequency = "monthly",
    latest_date = as.character(max(bundle$c06_monthly$date)),
    series_meta = list(
      smeta("fx_share_total",  "Toplam DTH Payı", "Total FX Share", "%", "DERIVED", "line", "claret"),
      smeta("fx_share_hh",     "Gerçek Kişi DTH Payı", "Household FX Share", "%", "DERIVED", "line", "oxford"),
      smeta("fx_share_corp",   "Tüzel Kişi DTH Payı", "Corporate FX Share", "%", "DERIVED", "line", "teal"),
      smeta("try_share_total", "TL Payı", "TRY Share", "%", "DERIVED", "dashed", "muted")
    ),
    kpis = list(
      make_kpi(bundle$c06_monthly, "fx_share_total", "Toplam DTH Payı", "Total FX Share", "%", "pp"),
      make_kpi(bundle$c06_monthly, "fx_share_hh",    "Gerçek Kişi DTH", "Household FX", "%", "pp"),
      make_kpi(bundle$c06_dth_flows, "flow_total_4w", "4H DTH Akımı", "4W FX Flow", "M$", "M$")
    ),
    data = prep_df(bundle$c06_monthly),
    secondary = list(
      kkm_history = list(
        title = list(tr = "KKM Tarihsel Stoku (2021–2026, Milyar USD Karşılığı)", en = "Historical KKM Stock (2021–2026, USD bn eq.)"),
        unit = "USD bn",
        data = prep_df(bundle$c06_kkm)
      ),
      dth_weekly_flows = list(
        title = list(tr = "Parite Etkisinden Arındırılmış Haftalık DTH Değişimi (Milyon USD)", en = "Parity-Adjusted Weekly FX Deposit Flows (USD mn)"),
        unit = "USD mn",
        data = prep_df(bundle$c06_dth_flows)
      )
    )
  ),

  # 7
  list(
    id = "reer_zscore",
    slug = "reer-zscore",
    module = "external_balance",
    title = list(
      tr = "Reel Efektif Döviz Kuru (TÜFE ve ÜFE Bazlı) Z-Skoru",
      en = "Real Effective Exchange Rate (CPI & PPI Based) Z-Score"
    ),
    subtitle = list(
      tr = "2025=100 bazlı endeks ve 1994–güncel dönem ortalamasından standart sapma",
      en = "2025=100 base index and standard deviations from 1994–present mean"
    ),
    methodology = list(
      tr = "TCMB'nin yeni 2025=100 bazlı TÜFE (TP.RK.T1.Y) ve Yİ-ÜFE (TP.RK.U01.Y) reel efektif kur endeksleri için 1994'ten itibaren tüm örneklem ortalaması ve standart sapmasıyla Z-skoru ile 10 yıllık (120 ay) kayan Z-skoru hesaplanmıştır. 0 üzeri değer tarihsel ortalamaya göre reel değerlenmeye işaret eder.",
      en = "Long-run Z-scores (1994–present) and 10-year rolling (120M) Z-scores are calculated on CBRT's 2025=100 CPI-based (TP.RK.T1.Y) and PPI-based (TP.RK.U01.Y) REER indices. Positive values denote real appreciation relative to the historical mean."
    ),
    source = src_obj,
    unit = "σ / index",
    frequency = "monthly",
    latest_date = as.character(max(bundle$c07$date)),
    stats = meta$reer_stats,
    series_meta = list(
      smeta("z_cpi",    "TÜFE Bazlı Z-Skoru (1994+)", "CPI REER Z-Score (1994+)", "σ", "TP.RK.T1.Y", "line", "claret"),
      smeta("z_ppi",    "ÜFE Bazlı Z-Skoru (1994+)",  "PPI REER Z-Score (1994+)", "σ", "TP.RK.U01.Y", "line", "oxford"),
      smeta("reer_cpi", "TÜFE Bazlı REER (2025=100)", "CPI REER (2025=100)", "idx", "TP.RK.T1.Y", "line", "slate"),
      smeta("reer_ppi", "ÜFE Bazlı REER (2025=100)",  "PPI REER (2025=100)", "idx", "TP.RK.U01.Y", "line", "teal")
    ),
    kpis = list(
      make_kpi(bundle$c07, "reer_cpi", "TÜFE REER (2025=100)", "CPI REER (2025=100)", "idx", "puan"),
      make_kpi(bundle$c07, "z_cpi",    "TÜFE Z-Skoru", "CPI Z-Score", "σ", "σ"),
      make_kpi(bundle$c07, "reer_ppi", "ÜFE REER (2025=100)", "PPI REER (2025=100)", "idx", "puan")
    ),
    reference_lines = list(
      list(value = 0,  label = list(tr = "Ortalama (0σ)", en = "Mean (0σ)")),
      list(value = 1,  label = list(tr = "+1σ", en = "+1σ")),
      list(value = -1, label = list(tr = "-1σ", en = "-1σ"))
    ),
    data = prep_df(bundle$c07)
  ),

  # 8
  list(
    id = "core_current_account_12m",
    slug = "core-current-account-balance",
    module = "external_balance",
    title = list(
      tr = "12 Aylık Birikimli Cari Denge (Toplam vs. Altın ve Enerji Hariç)",
      en = "12-Month Rolling Current Account Balance (Total vs. Core)"
    ),
    subtitle = list(
      tr = "Milyar ABD Doları, 12 aylık kayan toplam",
      en = "USD billion, 12-month rolling sum"
    ),
    methodology = list(
      tr = "bie_hariccariacik grubundaki aylık milyon USD verilerin 12 aylık kayan toplamı 1.000'e bölünerek milyar USD'ye çevrilmiştir. Altın ve enerji hariç çekirdek denge, dış ticaretteki yapısal dengelenmeyi emtia ve altın şoklarından ayırır.",
      en = "Monthly USD million figures from bie_hariccariacik are aggregated as 12-month rolling sums and converted to USD billion. Excluding non-monetary gold and energy isolates structural external balance dynamics."
    ),
    source = src_obj,
    unit = "USD bn",
    frequency = "monthly",
    latest_date = as.character(max(bundle$c08$date)),
    series_meta = list(
      smeta("ca_total_12m",          "Toplam Cari Denge (12A)", "Total CA (12M)", "USD bn", "TP.HARICCARIACIK.K1", "line", "claret"),
      smeta("ca_ex_gold_energy_12m", "Altın ve Enerji Hariç (12A)", "Ex-Gold & Energy (12M)", "USD bn", "TP.HARICCARIACIK.K10", "line", "oxford"),
      smeta("ca_ex_energy_12m",      "Enerji Hariç (12A)", "Ex-Energy (12M)", "USD bn", "TP.HARICCARIACIK.K9", "dashed", "teal"),
      smeta("ca_ex_gold_12m",        "Altın Hariç (12A)", "Ex-Gold (12M)", "USD bn", "TP.HARICCARIACIK.K8", "dashed", "muted")
    ),
    kpis = list(
      make_kpi(bundle$c08, "ca_total_12m",          "Toplam Cari (12A)", "Total CA (12M)", "B$", "B$"),
      make_kpi(bundle$c08, "ca_ex_gold_energy_12m", "Çekirdek Cari (12A)", "Core CA (12M)", "B$", "B$"),
      make_kpi(bundle$c08, "ca_total_m",            "Son Ay Cari", "Latest Monthly", "B$", "B$")
    ),
    reference_lines = list(list(value = 0, label = list(tr = "Denge (0)", en = "Balance (0)"))),
    data = prep_df(bundle$c08)
  ),

  # 9
  list(
    id = "supply_vs_demand_gap",
    slug = "production-vs-card-spending",
    module = "real_economy",
    title = list(
      tr = "Arz – Talep Makası: Üretim Güven Endeksleri vs. Reel Kart Harcamaları",
      en = "Supply vs. Demand Gap: Manufacturing Sentiment vs. Real Card Spending"
    ),
    subtitle = list(
      tr = "Z-skoru karşılaştırması ve orijinal birimler (KKO %, RKGE 100=eşik, Reel Kart 2025=100)",
      en = "Z-score comparison and native units (CUR %, RSCI 100=neutral, Real Card 2025=100)"
    ),
    methodology = list(
      tr = "Haftalık banka/kredi kartı harcama akımları (TP.KKHARTUT.KT1), 4 ve 5 Cuma takvim sapmasını gidermek için aylık günlük-ortalamaya çevrilmiş, yalnızca tam aylar (≥4 hafta) alınarak mevsimsellikten arındırılmış TÜFE (2025=100) ile reelleştirilip 2025=100 endeksine dönüştürülmüştür. Z-skorları ortak 2015-03 sonrası dönem ortalaması/SS ile hesaplanır.",
      en = "Weekly card spending flows (TP.KKHARTUT.KT1) are converted to monthly daily averages (full months with ≥4 weeks only) to avoid 4- vs 5-Friday bias, deflated by SA CPI (2025=100), and rebased to 2025=100. Z-scores share a common 2015-03 onward sample."
    ),
    source = src_obj,
    unit = "Z / idx",
    frequency = "monthly",
    latest_date = as.character(max(bundle$c09$date)),
    series_meta = list(
      smeta("card_yoy_z",    "Reel Kart Harc. (YoY Z)", "Real Card Spend (YoY Z)", "σ", "TP.KKHARTUT.KT1", "line", "claret"),
      smeta("kko_z",         "KKO (MA, Z)", "CUR (SA, Z)", "σ", "TP.KKO.MA", "line", "oxford"),
      smeta("rkge_z",        "RKGE (MA, Z)", "RSCI (SA, Z)", "σ", "TP.GY1.N2.MA", "line", "teal"),
      smeta("kko_sa",        "KKO (MA, %)", "CUR (SA, %)", "%", "TP.KKO.MA", "line", "oxford"),
      smeta("rkge_sa",       "RKGE (MA)", "RSCI (SA)", "idx", "TP.GY1.N2.MA", "line", "teal"),
      smeta("real_card_yoy", "Reel Kart Harcaması (YoY)", "Real Card Spend (YoY)", "%", "DERIVED", "bar", "claret")
    ),
    kpis = list(
      make_kpi(bundle$c09, "kko_sa",        "KKO (MA)", "CUR (SA)", "%", "pp"),
      make_kpi(bundle$c09, "rkge_sa",       "RKGE (MA)", "RSCI (SA)", "idx", "puan"),
      make_kpi(bundle$c09, "real_card_yoy", "Reel Kart (YoY)", "Real Card (YoY)", "%", "pp")
    ),
    reference_lines = list(list(value = 0, label = list(tr = "Ortalama (0σ)", en = "Mean (0σ)"))),
    data = prep_df(bundle$c09)
  ),

  # 10
  list(
    id = "gdp_growth_contributions",
    slug = "gdp-growth-decomposition",
    module = "real_economy",
    title = list(
      tr = "GSYH Yıllık Büyümesine Katkı Ayrıştırması",
      en = "GDP Annual Growth Contribution Decomposition"
    ),
    subtitle = list(
      tr = "Yüzde puan katkı (harcama yöntemi, önceki yıl aynı çeyrek nominal ağırlıklı)",
      en = "Percentage-point contributions (expenditure approach, prior-year nominal weights)"
    ),
    methodology = list(
      tr = "Zincirlenmiş hacim bileşenleri toplanabilir olmadığından, her kalemin (P311+P312 özel tüketim, P32 devlet, P51G yatırım, P6 ihracat, −P7 ithalat) büyüme katkısı t−4 çeyreğin cari GSYH içindeki payı ile reel yıllık büyümesinin çarpımı olarak hesaplanmıştır. Stok değişimi ve zincirleme farkı (inv_resid_pp), bileşen katkılarının toplamının resmî yıllık GSYH büyümesine birebir eşitlenmesini sağlar.",
      en = "Because chained volume indices are non-additive, each component's contribution equals its t−4 nominal GDP share multiplied by its YoY volume growth (imports P7 enter with a negative sign). Inventories plus chain-linking residual ensures the stacked bars sum identically to headline YoY GDP growth."
    ),
    source = src_obj,
    unit = "pp / %",
    frequency = "quarterly",
    latest_date = as.character(max(bundle$c10$date)),
    series_meta = list(
      smeta("gdp_yoy",        "GSYH Yıllık Büyüme", "Headline GDP YoY", "%", "TP.GSYIH20.CY.B1GQ", "line", "ink"),
      smeta("priv_cons_pp",   "Özel Tüketim", "Private Consumption", "pp", "P311+P312", "stack", "claret"),
      smeta("gfcf_pp",        "Yatırımlar (GFCF)", "Investment (GFCF)", "pp", "P51G", "stack", "oxford"),
      smeta("gov_pp",         "Kamu Tüketimi", "Government Cons.", "pp", "P32", "stack", "teal"),
      smeta("net_exports_pp", "Net İhracat", "Net Exports", "pp", "P6-P7", "stack", "amber"),
      smeta("inv_resid_pp",   "Stok + Zincir Farkı", "Inventories & Residual", "pp", "RESID", "stack", "muted")
    ),
    kpis = list(
      make_kpi(bundle$c10, "gdp_yoy",        "GSYH Büyüme", "GDP Growth", "%", "pp"),
      make_kpi(bundle$c10, "priv_cons_pp",   "Özel Tüketim Katkısı", "Priv. Cons. Contrib.", "pp", "pp"),
      make_kpi(bundle$c10, "net_exports_pp", "Net İhracat Katkısı", "Net Exp. Contrib.", "pp", "pp")
    ),
    reference_lines = list(list(value = 0, label = list(tr = "0%", en = "0%"))),
    data = prep_df(bundle$c10)
  )
)

# 10 grafik JSON dosyasını yaz
manifest_charts <- list()
for (ch in charts_payload) {
  out_path <- file.path(latest_dir, paste0(ch$id, ".json"))
  write_json_utf8(ch, out_path, pretty = FALSE)
  sz_kb <- round(file.info(out_path)$size / 1024, 1)
  cat(sprintf("  [JSON] %-30s -> %5.1f KB (%d satır)\n", paste0(ch$id, ".json"), sz_kb, nrow(ch$data)))

  manifest_charts[[length(manifest_charts) + 1L]] <- list(
    id          = ch$id,
    slug        = ch$slug,
    module      = ch$module,
    title       = ch$title,
    subtitle    = ch$subtitle,
    unit        = ch$unit,
    frequency   = ch$frequency,
    latest_date = ch$latest_date,
    file        = paste0(ch$id, ".json"),
    kpis        = ch$kpis
  )
}

# Ana manifest.json
manifest <- list(
  project       = list(
    id             = cat_cfg$project$id,
    name           = list(tr = cat_cfg$project$name_tr, en = cat_cfg$project$name_en),
    source         = src_obj,
    default_locale = cat_cfg$project$default_locale,
    locales        = cat_cfg$project$locales
  ),
  built_at      = meta$built_at,
  as_of_date    = meta$as_of_date,
  live_snapshot = meta$live_snapshot,
  modules       = lapply(cat_cfg$modules, function(m) {
    list(id = m$id, order = m$order, title = list(tr = m$title_tr, en = m$title_en))
  }),
  charts        = manifest_charts
)

manifest_path <- file.path(latest_dir, "manifest.json")
write_json_utf8(manifest, manifest_path, pretty = TRUE)

# Hafif tarihli vintage özeti (Git reposunu şişirmeden revizyon takibi için)
vintage_path <- file.path(vintage_dir, paste0(meta$as_of_date, ".json"))
vintage_obj <- list(
  as_of_date    = meta$as_of_date,
  built_at      = meta$built_at,
  live_snapshot = meta$live_snapshot,
  headline_kpis = lapply(manifest_charts, function(mc) list(id = mc$id, latest_date = mc$latest_date, kpis = mc$kpis))
)
write_json_utf8(vintage_obj, vintage_path, pretty = TRUE)

cat(sprintf("\nTamamlandı! manifest.json + %d grafik JSON -> %s\n", length(charts_payload), latest_dir))
cat(sprintf("Vintage özeti -> %s\n", vintage_path))
