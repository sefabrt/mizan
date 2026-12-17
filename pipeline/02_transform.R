# ==============================================================================
# 02_transform.R
# Amaç: pipeline/tmp/raw/*.csv ham EVDS3 verilerini ekonometrik olarak
#       dönüştürür (Fisher reel faiz, 2025=100 SA ana eğilim, 13H ivme,
#       dolarizasyon, REER Z-skoru, 12A cari denge, Laspeyres GSYH katkısı)
#       ve pipeline/tmp/processed/ altına temiz RDS dosyaları kaydeder.
# ==============================================================================

required_pkgs <- c("dplyr", "readr", "purrr", "tibble", "yaml")
missing_pkgs <- required_pkgs[!vapply(required_pkgs, requireNamespace, logical(1), quietly = TRUE)]
if (length(missing_pkgs) > 0) {
  stop("Eksik paket: ", paste(missing_pkgs, collapse = ", "), call. = FALSE)
}

suppressPackageStartupMessages({
  library(dplyr)
  library(readr)
  library(purrr)
  library(tibble)
  library(yaml)
})

raw_dir  <- "pipeline/tmp/raw"
proc_dir <- "pipeline/tmp/processed"
dir.create(proc_dir, recursive = TRUE, showWarnings = FALSE)

# --- Yardımcı fonksiyonlar (ek paket gerektirmeyen güvenli hesaplamalar) ---
load_raw <- function(alias) {
  fpath <- file.path(raw_dir, paste0(alias, ".csv"))
  if (!file.exists(fpath)) stop("Ham dosya bulunamadı: ", fpath, call. = FALSE)
  read_csv(
    fpath,
    col_types = cols(
      raw_date = col_character(),
      date     = col_date(),
      value    = col_double()
    ),
    show_col_types = FALSE
  ) |>
    filter(!is.na(date), !is.na(value)) |>
    arrange(date)
}

month_start <- function(d) as.Date(format(d, "%Y-%m-01"))

agg_monthly <- function(df, fun = c("mean", "last"), col_name = "value") {
  fun <- match.arg(fun)
  out <- df |>
    mutate(date = month_start(date)) |>
    arrange(date) |>
    group_by(date) |>
    summarise(
      val = if (fun == "mean") mean(value, na.rm = TRUE) else dplyr::last(value),
      .groups = "drop"
    )
  names(out)[2] <- col_name
  out
}

# Eksik ay varsa lag kaymasını önlemek için kesintisiz aylık ızgara oluştur
complete_months <- function(df) {
  grid <- tibble(date = seq.Date(min(df$date), max(df$date), by = "month"))
  left_join(grid, df, by = "date")
}

roll_sum <- function(x, k) {
  n <- length(x)
  out <- rep(NA_real_, n)
  if (n < k) return(out)
  for (i in seq.int(k, n)) {
    w <- x[(i - k + 1L):i]
    if (!anyNA(w)) out[i] <- sum(w)
  }
  out
}

roll_mean <- function(x, k) {
  n <- length(x)
  out <- rep(NA_real_, n)
  if (n < k) return(out)
  for (i in seq.int(k, n)) {
    w <- x[(i - k + 1L):i]
    if (!anyNA(w)) out[i] <- mean(w)
  }
  out
}

roll_sd <- function(x, k) {
  n <- length(x)
  out <- rep(NA_real_, n)
  if (n < k) return(out)
  for (i in seq.int(k, n)) {
    w <- x[(i - k + 1L):i]
    if (!anyNA(w)) out[i] <- stats::sd(w)
  }
  out
}

fisher_real <- function(nom_pct, infl_pct) {
  ((1 + nom_pct / 100) / (1 + infl_pct / 100) - 1) * 100
}

pct_change <- function(x, lag_n) (x / dplyr::lag(x, lag_n) - 1) * 100
ann_change <- function(x, lag_n, periods_per_year) {
  ((x / dplyr::lag(x, lag_n)) ^ (periods_per_year / lag_n) - 1) * 100
}

round_num <- function(df, digits = 2) {
  df |> mutate(across(where(is.numeric), ~ round(.x, digits)))
}

# --- Ortak Para Politikası Rejim Bantları (tarafsız tarihsel referans) ---
regimes <- list(
  list(
    id = "wide_corridor",
    start = "2011-01-01", end = "2013-05-01",
    label_tr = "Geniş Faiz Koridoru", label_en = "Wide Rate Corridor"
  ),
  list(
    id = "tight_2018",
    start = "2018-09-01", end = "2019-06-01",
    label_tr = "2018–2019 Sıkılaştırma", label_en = "2018–2019 Tightening"
  ),
  list(
    id = "easing_2021",
    start = "2021-09-01", end = "2023-05-01",
    label_tr = "Faiz İndirim Döngüsü", label_en = "Rate-Cutting Cycle"
  ),
  list(
    id = "tight_2023",
    start = "2023-06-01", end = "2024-11-01",
    label_tr = "Parasal Sıkılaşma", label_en = "Monetary Tightening"
  ),
  list(
    id = "disinflation_easing",
    start = "2024-12-01", end = "2026-12-01",
    label_tr = "Kademeli İndirim", label_en = "Gradual Easing"
  )
)

# --- Ham serileri yükle ---
policy_m      <- load_raw("policy_rate")      |> select(date, policy_rate = value)
wafc_d        <- load_raw("wafc")
bid_d         <- load_raw("corridor_bid")
ask_d         <- load_raw("corridor_ask")
tlref_d       <- load_raw("tlref")
dep_3m_w      <- load_raw("deposit_try_3m")
dep_tot_w     <- load_raw("deposit_try_total")

cpi_raw       <- load_raw("cpi_headline")     |> select(date, cpi = value)
cpi_sa_raw    <- load_raw("cpi_sa_headline")  |> select(date, cpi_sa = value)
core_b_sa_raw <- load_raw("cpi_sa_core_b")    |> select(date, core_b_sa = value)
core_c_sa_raw <- load_raw("cpi_sa_core_c")    |> select(date, core_c_sa = value)
core_b_raw    <- load_raw("core_b")           |> select(date, core_b = value)
core_c_raw    <- load_raw("core_c")           |> select(date, core_c = value)
goods_raw     <- load_raw("cpi_goods")        |> select(date, goods = value)
services_raw  <- load_raw("cpi_services")     |> select(date, services = value)
rent_raw      <- load_raw("cpi_rent")         |> select(date, rent = value)

exp_mkt_raw   <- load_raw("exp_market_12m")   |> select(date, exp_market = value)
exp_real_raw  <- load_raw("exp_real_12m")     |> select(date, exp_real = value)
exp_hh_raw    <- load_raw("exp_hh_12m")       |> select(date, exp_hh = value)

usdtry_m      <- load_raw("usdtry_eom")       |> select(date, usdtry = value)

# Ortak TÜFE baz tablosu (YoY ve SA MoM / 3A yıllıklandırılmış)
cpi_panel <- cpi_raw |>
  full_join(cpi_sa_raw, by = "date") |>
  full_join(core_b_sa_raw, by = "date") |>
  full_join(core_c_sa_raw, by = "date") |>
  full_join(core_b_raw, by = "date") |>
  full_join(core_c_raw, by = "date") |>
  full_join(goods_raw, by = "date") |>
  full_join(services_raw, by = "date") |>
  full_join(rent_raw, by = "date") |>
  arrange(date) |>
  complete_months() |>
  mutate(
    cpi_yoy       = pct_change(cpi, 12L),
    cpi_mom       = pct_change(cpi, 1L),
    cpi_sa_mom    = pct_change(cpi_sa, 1L),
    cpi_sa_3m_ann = ann_change(cpi_sa, 3L, 12),
    core_b_sa_mom = pct_change(core_b_sa, 1L),
    core_b_sa_3m  = ann_change(core_b_sa, 3L, 12),
    core_c_sa_mom = pct_change(core_c_sa, 1L),
    core_c_sa_3m  = ann_change(core_c_sa, 3L, 12),
    core_b_yoy    = pct_change(core_b, 12L),
    core_c_yoy    = pct_change(core_c, 12L),
    goods_yoy     = pct_change(goods, 12L),
    services_yoy  = pct_change(services, 12L),
    rent_yoy      = pct_change(rent, 12L),
    spread_svc_goods = services_yoy - goods_yoy
  )

# Güncel günlük/haftalık canlı anlık göstergeler (ay tamamlanmamışsa bile güncel kalır)
last_row <- function(df) df[nrow(df), ]
live_snapshot <- list(
  wafc = list(date = as.character(last_row(wafc_d)$date), value = round(last_row(wafc_d)$value, 2)),
  corridor_bid = list(date = as.character(last_row(bid_d)$date), value = round(last_row(bid_d)$value, 2)),
  corridor_ask = list(date = as.character(last_row(ask_d)$date), value = round(last_row(ask_d)$value, 2)),
  tlref = list(date = as.character(last_row(tlref_d)$date), value = round(last_row(tlref_d)$value, 2)),
  deposit_try_3m = list(date = as.character(last_row(dep_3m_w)$date), value = round(last_row(dep_3m_w)$value, 2)),
  deposit_try_total = list(date = as.character(last_row(dep_tot_w)$date), value = round(last_row(dep_tot_w)$value, 2)),
  usdtry = list(date = as.character(last_row(usdtry_m)$date), value = round(last_row(usdtry_m)$usdtry, 2))
)

# ==============================================================================
# 1) policy_rate_vs_cpi
# ==============================================================================
c01_max <- min(max(policy_m$date), max(cpi_raw$date))
c01 <- policy_m |>
  left_join(agg_monthly(wafc_d, "mean", "wafc"), by = "date") |>
  left_join(agg_monthly(bid_d,  "last", "corridor_bid"), by = "date") |>
  left_join(agg_monthly(ask_d,  "last", "corridor_ask"), by = "date") |>
  left_join(cpi_panel |> select(date, cpi_yoy), by = "date") |>
  filter(date >= as.Date("2010-01-01"), date <= c01_max) |>
  arrange(date) |>
  round_num(2)

# ==============================================================================
# 2) real_rates_spread (Kesin Fisher denklemi)
# ==============================================================================
c02 <- policy_m |>
  left_join(agg_monthly(dep_3m_w,  "mean", "deposit_try_3m"), by = "date") |>
  left_join(agg_monthly(dep_tot_w, "mean", "deposit_try_total"), by = "date") |>
  left_join(cpi_panel |> select(date, cpi_yoy), by = "date") |>
  left_join(exp_mkt_raw, by = "date") |>
  left_join(exp_real_raw, by = "date") |>
  left_join(exp_hh_raw, by = "date") |>
  filter(date >= as.Date("2010-01-01"), date <= c01_max) |>
  mutate(
    real_policy_ex_post   = fisher_real(policy_rate, cpi_yoy),
    real_policy_ex_ante   = fisher_real(policy_rate, exp_market),
    real_deposit_ex_ante  = fisher_real(deposit_try_3m, exp_market),
    real_deposit_ex_post  = fisher_real(deposit_try_3m, cpi_yoy)
  ) |>
  select(
    date, real_policy_ex_post, real_policy_ex_ante,
    real_deposit_ex_ante, real_deposit_ex_post,
    deposit_try_3m, exp_market, exp_real, exp_hh
  ) |>
  arrange(date) |>
  round_num(2)

# ==============================================================================
# 3) cpi_yoy_vs_sa_mom
# ==============================================================================
c03 <- cpi_panel |>
  select(
    date, cpi_yoy, cpi_mom,
    cpi_sa_mom, cpi_sa_3m_ann,
    core_b_sa_mom, core_c_sa_mom, core_c_sa_3m
  ) |>
  filter(date >= as.Date("2010-01-01")) |>
  arrange(date) |>
  round_num(2)

# ==============================================================================
# 4) goods_vs_services_inflation
# ==============================================================================
c04 <- cpi_panel |>
  select(date, goods_yoy, services_yoy, rent_yoy, core_b_yoy, core_c_yoy, spread_svc_goods) |>
  filter(date >= as.Date("2010-01-01")) |>
  arrange(date) |>
  round_num(2)

# ==============================================================================
# 5) credit_growth (Aylık uzun tarihçe + Haftalık 13H ivme)
# ==============================================================================
cr_tot_m  <- load_raw("credit_dom_total_m") |> select(date, cr_total = value)
cr_corp_m <- load_raw("credit_corp_m")      |> select(date, cr_corp = value)
cr_hh_m   <- load_raw("credit_hh_m")        |> select(date, cr_hh = value)

c05_monthly <- cr_tot_m |>
  full_join(cr_corp_m, by = "date") |>
  full_join(cr_hh_m, by = "date") |>
  left_join(cpi_panel |> select(date, cpi_yoy), by = "date") |>
  arrange(date) |>
  complete_months() |>
  mutate(
    total_nom_yoy  = pct_change(cr_total, 12L),
    corp_nom_yoy   = pct_change(cr_corp, 12L),
    hh_nom_yoy     = pct_change(cr_hh, 12L),
    total_real_yoy = fisher_real(total_nom_yoy, cpi_yoy),
    corp_real_yoy  = fisher_real(corp_nom_yoy, cpi_yoy),
    hh_real_yoy    = fisher_real(hh_nom_yoy, cpi_yoy),
    total_bn_tl    = cr_total / 1e6
  ) |>
  select(date, total_real_yoy, corp_real_yoy, hh_real_yoy, total_nom_yoy, corp_nom_yoy, hh_nom_yoy, total_bn_tl) |>
  filter(date >= as.Date("2010-01-01"), !is.na(total_real_yoy)) |>
  round_num(2)

cw_tot  <- load_raw("credit_dom_total_w")  |> select(date, w_total = value)
cw_cons <- load_raw("credit_cons_w")       |> select(date, w_cons = value)
cw_card <- load_raw("credit_card_hh_w")    |> select(date, w_card = value)
cw_ctot <- load_raw("credit_comm_total_w") |> select(date, w_comm_tot = value)
cw_ctry <- load_raw("credit_comm_try_w")   |> select(date, w_comm_try = value)
cw_cfx  <- load_raw("credit_comm_fx_w")    |> select(date, w_comm_fx = value)

c05_weekly <- cw_tot |>
  full_join(cw_cons, by = "date") |>
  full_join(cw_card, by = "date") |>
  full_join(cw_ctot, by = "date") |>
  full_join(cw_ctry, by = "date") |>
  full_join(cw_cfx,  by = "date") |>
  arrange(date) |>
  mutate(
    total_13w_ann    = ann_change(w_total,    13L, 52),
    cons_13w_ann     = ann_change(w_cons,     13L, 52),
    card_hh_13w_ann  = ann_change(w_card,     13L, 52),
    comm_tot_13w_ann = ann_change(w_comm_tot, 13L, 52),
    comm_try_13w_ann = ann_change(w_comm_try, 13L, 52),
    comm_fx_13w_ann  = ann_change(w_comm_fx,  13L, 52),
    total_bn_tl      = w_total / 1e6,
    lag_gap_days     = as.numeric(date - dplyr::lag(date, 13L))
  ) |>
  filter(!is.na(total_13w_ann))

if (any(abs(c05_weekly$lag_gap_days - 91) > 4, na.rm = TRUE)) {
  warning("Haftalık kredi serisinde 13 haftalık aralıkta düzensiz tatil/eksik hafta boşluğu tespit edildi.", call. = FALSE)
}

c05_weekly <- c05_weekly |>
  select(
    date, total_13w_ann, cons_13w_ann, card_hh_13w_ann,
    comm_tot_13w_ann, comm_try_13w_ann, comm_fx_13w_ann, total_bn_tl
  ) |>
  round_num(2)

# ==============================================================================
# 6) dollarization_composition (Mevduat payları + KKM tarihsel + Parite arındırılmış DTH akımı)
# ==============================================================================
d_try_corp <- load_raw("dep_try_corp_m") |> select(date, try_corp = value)
d_try_hh   <- load_raw("dep_try_hh_m")   |> select(date, try_hh = value)
d_fx_hh    <- load_raw("dep_fx_hh_m")    |> select(date, fx_hh = value)
d_fx_corp  <- load_raw("dep_fx_corp_m")  |> select(date, fx_corp = value)

c06_monthly <- d_try_corp |>
  full_join(d_try_hh, by = "date") |>
  full_join(d_fx_hh, by = "date") |>
  full_join(d_fx_corp, by = "date") |>
  left_join(usdtry_m, by = "date") |>
  arrange(date) |>
  mutate(
    try_total        = try_hh + try_corp,
    fx_total         = fx_hh + fx_corp,
    dep_total        = try_total + fx_total,
    fx_share_total   = (fx_total / dep_total) * 100,
    try_share_total  = (try_total / dep_total) * 100,
    fx_share_hh      = (fx_hh / (try_hh + fx_hh)) * 100,
    fx_share_corp    = (fx_corp / (try_corp + fx_corp)) * 100,
    try_total_bn_tl  = try_total / 1e6,
    fx_total_bn_tl   = fx_total / 1e6,
    fx_total_bn_usd  = fx_total_bn_tl / usdtry
  ) |>
  select(
    date, fx_share_total, try_share_total, fx_share_hh, fx_share_corp,
    try_total_bn_tl, fx_total_bn_tl, fx_total_bn_usd
  ) |>
  filter(date >= as.Date("2010-01-01")) |>
  round_num(2)

kkm_fx  <- load_raw("kkm_fx_usd") |> select(date, kkm_fx_bn_usd = value)
kkm_try <- load_raw("kkm_try")    |> select(date, kkm_try_bn_tl = value)

c06_kkm <- kkm_fx |>
  full_join(kkm_try, by = "date") |>
  left_join(usdtry_m, by = "date") |>
  arrange(date) |>
  mutate(kkm_total_bn_usd = kkm_fx_bn_usd + (kkm_try_bn_tl / usdtry)) |>
  select(date, kkm_total_bn_usd, kkm_fx_bn_usd, kkm_try_bn_tl) |>
  round_num(2)

dth_tot  <- load_raw("dth_flow_adj_total") |> select(date, flow_total = value)
dth_hh   <- load_raw("dth_flow_adj_hh")    |> select(date, flow_hh = value)
dth_corp <- load_raw("dth_flow_adj_corp")  |> select(date, flow_corp = value)

c06_dth_flows <- dth_tot |>
  full_join(dth_hh, by = "date") |>
  full_join(dth_corp, by = "date") |>
  arrange(date) |>
  mutate(flow_total_4w = roll_sum(flow_total, 4L)) |>
  round_num(2)

# ==============================================================================
# 7) reer_zscore (1994–güncel, 2025=100 bazlı)
# ==============================================================================
reer_cpi_raw <- load_raw("reer_cpi") |> select(date, reer_cpi = value)
reer_ppi_raw <- load_raw("reer_ppi") |> select(date, reer_ppi = value)

reer_all <- reer_cpi_raw |>
  full_join(reer_ppi_raw, by = "date") |>
  arrange(date) |>
  complete_months()

reer_stats <- list(
  sample_start = as.character(min(reer_all$date)),
  sample_end   = as.character(max(reer_all$date)),
  cpi_mean     = round(mean(reer_all$reer_cpi, na.rm = TRUE), 2),
  cpi_sd       = round(stats::sd(reer_all$reer_cpi, na.rm = TRUE), 2),
  ppi_mean     = round(mean(reer_all$reer_ppi, na.rm = TRUE), 2),
  ppi_sd       = round(stats::sd(reer_all$reer_ppi, na.rm = TRUE), 2)
)

c07 <- reer_all |>
  mutate(
    z_cpi    = (reer_cpi - reer_stats$cpi_mean) / reer_stats$cpi_sd,
    z_ppi    = (reer_ppi - reer_stats$ppi_mean) / reer_stats$ppi_sd,
    z10y_cpi = (reer_cpi - roll_mean(reer_cpi, 120L)) / roll_sd(reer_cpi, 120L),
    z10y_ppi = (reer_ppi - roll_mean(reer_ppi, 120L)) / roll_sd(reer_ppi, 120L)
  ) |>
  round_num(2)

# ==============================================================================
# 8) core_current_account_12m (Milyar USD, 12 aylık birikimli)
# ==============================================================================
ca_tot <- load_raw("ca_total")          |> select(date, ca_total = value)
ca_xg  <- load_raw("ca_ex_gold")        |> select(date, ca_ex_gold = value)
ca_xe  <- load_raw("ca_ex_energy")      |> select(date, ca_ex_energy = value)
ca_xge <- load_raw("ca_ex_gold_energy") |> select(date, ca_ex_gold_energy = value)

c08 <- ca_tot |>
  full_join(ca_xg, by = "date") |>
  full_join(ca_xe, by = "date") |>
  full_join(ca_xge, by = "date") |>
  arrange(date) |>
  complete_months() |>
  mutate(
    ca_total_12m          = roll_sum(ca_total, 12L) / 1000,
    ca_ex_gold_12m        = roll_sum(ca_ex_gold, 12L) / 1000,
    ca_ex_energy_12m      = roll_sum(ca_ex_energy, 12L) / 1000,
    ca_ex_gold_energy_12m = roll_sum(ca_ex_gold_energy, 12L) / 1000,
    ca_total_m            = ca_total / 1000,
    ca_ex_gold_energy_m   = ca_ex_gold_energy / 1000
  ) |>
  select(
    date, ca_total_12m, ca_ex_gold_12m, ca_ex_energy_12m, ca_ex_gold_energy_12m,
    ca_total_m, ca_ex_gold_energy_m
  ) |>
  filter(date >= as.Date("2010-01-01")) |>
  round_num(2)

# ==============================================================================
# 9) supply_vs_demand_gap (KKO & RKGE vs. Reel Kart Harcamaları)
#    4/5 Cuma takvim etkisini silmek için aylık günlük-ortalama harcama kullanılır.
# ==============================================================================
kko_raw  <- load_raw("kko_sa")  |> select(date, kko_sa = value)
rkge_raw <- load_raw("rkge_sa") |> select(date, rkge_sa = value)
card_w   <- load_raw("card_spend_total")

card_m <- card_w |>
  mutate(date = month_start(date)) |>
  group_by(date) |>
  summarise(
    card_daily_avg = mean(value, na.rm = TRUE) / 7,
    n_weeks = n(),
    .groups = "drop"
  ) |>
  filter(n_weeks >= 4L) |>
  select(date, card_daily_avg)

c09_base <- kko_raw |>
  full_join(rkge_raw, by = "date") |>
  left_join(card_m, by = "date") |>
  left_join(cpi_panel |> select(date, cpi_sa), by = "date") |>
  arrange(date) |>
  complete_months() |>
  mutate(real_card_raw = card_daily_avg / cpi_sa)

card_base_2025 <- mean(
  c09_base$real_card_raw[c09_base$date >= as.Date("2025-01-01") & c09_base$date <= as.Date("2025-12-01")],
  na.rm = TRUE
)
if (!is.finite(card_base_2025) || card_base_2025 <= 0) {
  stop("Kart harcamaları 2025 baz değeri hesaplanamadı.", call. = FALSE)
}

c09_base <- c09_base |>
  mutate(
    real_card_idx = (real_card_raw / card_base_2025) * 100,
    real_card_yoy = pct_change(real_card_idx, 12L)
  ) |>
  filter(date >= as.Date("2015-03-01"), !is.na(real_card_yoy), !is.na(kko_sa), !is.na(rkge_sa))

z_score <- function(x) (x - mean(x, na.rm = TRUE)) / stats::sd(x, na.rm = TRUE)

c09 <- c09_base |>
  mutate(
    kko_z      = z_score(kko_sa),
    rkge_z     = z_score(rkge_sa),
    card_yoy_z = z_score(real_card_yoy)
  ) |>
  select(date, kko_sa, rkge_sa, real_card_idx, real_card_yoy, kko_z, rkge_z, card_yoy_z) |>
  round_num(2)

# ==============================================================================
# 10) gdp_growth_contributions (Önceki yıl aynı çeyrek nominal ağırlıklı Laspeyres katkısı)
#     P7 ithalat ham veride POZİTİF olduğu için -1 işareti ile çıkarılır!
# ==============================================================================
gdp_load <- function(alias, nm) load_raw(alias) |> select(date, raw_date, !!nm := value)

gdp_df <- gdp_load("gdp_nom_total", "nom_tot") |>
  left_join(gdp_load("gdp_nom_hh",    "nom_hh")    |> select(date, nom_hh),    by = "date") |>
  left_join(gdp_load("gdp_nom_npish", "nom_npish") |> select(date, nom_npish), by = "date") |>
  left_join(gdp_load("gdp_nom_gov",   "nom_gov")   |> select(date, nom_gov),   by = "date") |>
  left_join(gdp_load("gdp_nom_gfcf",  "nom_gfcf")  |> select(date, nom_gfcf),  by = "date") |>
  left_join(gdp_load("gdp_nom_inv",   "nom_inv")   |> select(date, nom_inv),   by = "date") |>
  left_join(gdp_load("gdp_nom_exp",   "nom_exp")   |> select(date, nom_exp),   by = "date") |>
  left_join(gdp_load("gdp_nom_imp",   "nom_imp")   |> select(date, nom_imp),   by = "date") |>
  left_join(gdp_load("gdp_vol_total", "vol_tot")   |> select(date, vol_tot),   by = "date") |>
  left_join(gdp_load("gdp_vol_hh",    "vol_hh")    |> select(date, vol_hh),    by = "date") |>
  left_join(gdp_load("gdp_vol_npish", "vol_npish") |> select(date, vol_npish), by = "date") |>
  left_join(gdp_load("gdp_vol_gov",   "vol_gov")   |> select(date, vol_gov),   by = "date") |>
  left_join(gdp_load("gdp_vol_gfcf",  "vol_gfcf")  |> select(date, vol_gfcf),  by = "date") |>
  left_join(gdp_load("gdp_vol_exp",   "vol_exp")   |> select(date, vol_exp),   by = "date") |>
  left_join(gdp_load("gdp_vol_imp",   "vol_imp")   |> select(date, vol_imp),   by = "date") |>
  arrange(date)

# Cari muhasebe kimliği doğrulama (maksimum fark ihmal edilebilir olmalı)
nom_check <- with(gdp_df, max(abs((nom_hh + nom_npish + nom_gov + nom_gfcf + nom_inv + nom_exp - nom_imp) - nom_tot), na.rm = TRUE))
if (nom_check > 100) {
  warning(sprintf("GSYH cari bileşen toplam farkı beklenenden yüksek: %.2f", nom_check), call. = FALSE)
}

contrib_pp <- function(nom, vol, nom_tot, sign = 1) {
  w_lag <- (sign * dplyr::lag(nom, 4L)) / dplyr::lag(nom_tot, 4L)
  g_vol <- (vol / dplyr::lag(vol, 4L)) - 1
  100 * w_lag * g_vol
}

c10_raw <- gdp_df |>
  mutate(
    gdp_yoy        = pct_change(vol_tot, 4L),
    hh_pp          = contrib_pp(nom_hh,    vol_hh,    nom_tot, +1),
    npish_pp       = contrib_pp(nom_npish, vol_npish, nom_tot, +1),
    priv_cons_pp   = hh_pp + npish_pp,
    gov_pp         = contrib_pp(nom_gov,   vol_gov,   nom_tot, +1),
    gfcf_pp        = contrib_pp(nom_gfcf,  vol_gfcf,  nom_tot, +1),
    exports_pp     = contrib_pp(nom_exp,   vol_exp,   nom_tot, +1),
    imports_pp     = contrib_pp(nom_imp,   vol_imp,   nom_tot, -1),
    net_exports_pp = exports_pp + imports_pp,
    inv_resid_pp   = gdp_yoy - (priv_cons_pp + gov_pp + gfcf_pp + net_exports_pp)
  ) |>
  filter(!is.na(gdp_yoy))

# Kesin toplam kontrolü
max_gdp_err <- max(abs(with(c10_raw, priv_cons_pp + gov_pp + gfcf_pp + net_exports_pp + inv_resid_pp - gdp_yoy)), na.rm = TRUE)
if (max_gdp_err > 1e-8) stop("GSYH katkı toplamı doğrulanamadı! Hata: ", max_gdp_err, call. = FALSE)

c10 <- c10_raw |>
  select(
    date, quarter = raw_date, gdp_yoy,
    priv_cons_pp, gov_pp, gfcf_pp, net_exports_pp,
    exports_pp, imports_pp, inv_resid_pp
  ) |>
  round_num(2)

# --- Processed RDS çıktıları ---
bundle <- list(
  meta = list(
    built_at       = format(Sys.time(), "%Y-%m-%dT%H:%M:%S%z"),
    as_of_date     = as.character(Sys.Date()),
    live_snapshot  = live_snapshot,
    regimes        = regimes,
    reer_stats     = reer_stats,
    gdp_nom_err    = round(nom_check, 4),
    gdp_sum_err    = max_gdp_err,
    card_z_window  = c(as.character(min(c09$date)), as.character(max(c09$date)))
  ),
  c01 = c01,
  c02 = c02,
  c03 = c03,
  c04 = c04,
  c05_monthly = c05_monthly,
  c05_weekly  = c05_weekly,
  c06_monthly = c06_monthly,
  c06_kkm     = c06_kkm,
  c06_dth_flows = c06_dth_flows,
  c07 = c07,
  c08 = c08,
  c09 = c09,
  c10 = c10
)

saveRDS(bundle, file.path(proc_dir, "mizan_bundle.rds"))

# --- Ekonometrik Doğrulama Özeti ---
fmt_last <- function(df, cols) {
  r <- df[nrow(df), ]
  vals <- vapply(cols, function(cn) sprintf("%s=%s", cn, as.character(r[[cn]])), character(1))
  sprintf("  son=%s | %s", as.character(r$date), paste(vals, collapse = ", "))
}

cat("=== 02_transform.R TAMAMLANDI ===\n")
cat(sprintf("GSYH cari kimlik maks. hata: %.4f (bin TL icinde)\n", nom_check))
cat(sprintf("GSYH katkı toplam maks. hata: %.2e (pp)\n\n", max_gdp_err))
cat("01 Politika Faizi vs TUFE:\n",      fmt_last(c01, c("policy_rate", "wafc", "cpi_yoy")), "\n")
cat("02 Reel Faizler (Fisher):\n",       fmt_last(c02, c("real_policy_ex_post", "real_policy_ex_ante", "real_deposit_ex_ante")), "\n")
cat("03 TUFE & SA Ana Egilim:\n",        fmt_last(c03, c("cpi_yoy", "cpi_sa_mom", "cpi_sa_3m_ann", "core_c_sa_mom")), "\n")
cat("04 Mal - Hizmet Makasi:\n",         fmt_last(c04, c("goods_yoy", "services_yoy", "rent_yoy", "spread_svc_goods")), "\n")
cat("05 Kredi (Aylik Reel YoY):\n",      fmt_last(c05_monthly, c("total_real_yoy", "corp_real_yoy", "hh_real_yoy")), "\n")
cat("05 Kredi (Haftalik 13H Yillik):\n", fmt_last(c05_weekly, c("total_13w_ann", "cons_13w_ann", "comm_try_13w_ann", "comm_fx_13w_ann")), "\n")
cat("06 Dolarizasyon (%):\n",            fmt_last(c06_monthly, c("fx_share_total", "fx_share_hh", "fx_share_corp")), "\n")
cat("06 KKM Son Gozlem:\n",              fmt_last(c06_kkm, c("kkm_total_bn_usd", "kkm_try_bn_tl")), "\n")
cat("06 DTH Parite Arind. Akim (M$):\n", fmt_last(c06_dth_flows, c("flow_total", "flow_total_4w")), "\n")
cat("07 REER Z-Skoru (1994+):\n",        fmt_last(c07, c("reer_cpi", "z_cpi", "reer_ppi", "z_ppi")), "\n")
cat("08 12A Cari Denge (Milyar $):\n",   fmt_last(c08, c("ca_total_12m", "ca_ex_gold_energy_12m")), "\n")
cat("09 Arz - Talep Makasi:\n",          fmt_last(c09, c("kko_sa", "rkge_sa", "real_card_idx", "real_card_yoy")), "\n")
cat("10 GSYH Katki (pp):\n",             fmt_last(c10, c("quarter", "gdp_yoy", "priv_cons_pp", "gfcf_pp", "net_exports_pp", "inv_resid_pp")), "\n")
cat("\nKaydedildi ->", file.path(proc_dir, "mizan_bundle.rds"), "\n")
