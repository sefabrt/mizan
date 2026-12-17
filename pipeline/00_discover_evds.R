# ==============================================================================
# 00_discover_evds.R
# Amaç: Yerel CBRT/cbRt kurulumunu kontrol et, EVDS3 bağlantısını test et ve
#       10 MVP grafiği için aday seri kodlarını pipeline/tmp/ içine çıkart.
# ==============================================================================

required_pkgs <- c("httr2", "jsonlite", "dplyr", "readr", "stringr", "tibble", "purrr")
missing_pkgs <- required_pkgs[!vapply(required_pkgs, requireNamespace, logical(1), quietly = TRUE)]
if (length(missing_pkgs) > 0) {
  stop(
    "Eksik R paketleri var. Önce şunu çalıştır:\ninstall.packages(c(",
    paste0('"', missing_pkgs, '"', collapse = ", "),
    "))",
    call. = FALSE
  )
}

suppressPackageStartupMessages({
  library(httr2)
  library(jsonlite)
  library(dplyr)
  library(readr)
  library(stringr)
  library(tibble)
  library(purrr)
})

# Proje kökündeki .Renviron'ı oturumu yeniden başlatmadan yükle
if (file.exists(".Renviron")) readRenviron(".Renviron")

api_key  <- trimws(Sys.getenv("EVDS_API_KEY", unset = ""))
base_url <- sub("/+$", "", trimws(Sys.getenv("EVDS_BASE_URL", unset = "https://evds3.tcmb.gov.tr/igmevdsms-dis")))

if (!nzchar(api_key) || grepl("BURAYA_", api_key, fixed = TRUE)) {
  stop("EVDS_API_KEY bulunamadı. Kök dizindeki .Renviron dosyasını düzenle.", call. = FALSE)
}

dir.create("pipeline/tmp", recursive = TRUE, showWarnings = FALSE)

# 1) Kurulu TCMB R paketlerini raporla
cat("=== Yerel TCMB R Paket Kontrolü ===\n")
found_any <- FALSE
for (pkg in c("CBRT", "cbRt")) {
  if (requireNamespace(pkg, quietly = TRUE)) {
    found_any <- TRUE
    cat(sprintf("- %s v%s kurulu | Örnek exportlar: %s\n",
                pkg,
                as.character(utils::packageVersion(pkg)),
                paste(head(sort(getNamespaceExports(pkg)), 12), collapse = ", ")))
  }
}
if (!found_any) cat("- CBRT veya cbRt kurulu değil (bu script doğrudan httr2 ile çalışır).\n")

# 2) Yardımcı fonksiyonlar
norm_txt <- function(x) {
  x <- ifelse(is.na(x), "", as.character(x))
  x <- gsub("İ", "i", x, fixed = TRUE)
  x <- gsub("I", "i", x, fixed = TRUE)
  x <- gsub("ı", "i", x, fixed = TRUE)
  x <- tolower(x)
  chartr("ğüşöçĞÜŞÖÇ", "gusocgusoc", x)
}

pick_col <- function(df, candidates) {
  hit <- intersect(candidates, names(df))
  if (length(hit) == 0) rep(NA_character_, nrow(df)) else as.character(df[[hit[1]]])
}

evds_get <- function(path) {
  url <- paste0(base_url, "/", sub("^/+", "", path))
  resp <- request(url) |>
    req_headers(key = api_key, Accept = "application/json") |>
    req_timeout(30) |>
    req_error(is_error = function(resp) FALSE) |>
    req_perform()

  status <- resp_status(resp)
  body   <- resp_body_string(resp)

  if (status != 200) {
    stop(sprintf(
      "EVDS3 isteği başarısız (HTTP %d)\nURL: %s\nYanıt (ilk 300 krk): %s\n\n%s",
      status, url, substr(body, 1, 300),
      "Kontrol et: (1) EVDS_API_KEY doğru mu? (2) .Renviron EVDS_BASE_URL güncel EVDS3 API yolu ile eşleşiyor mu?"
    ), call. = FALSE)
  }

  parsed <- jsonlite::fromJSON(body, simplifyDataFrame = TRUE)
  if (is.data.frame(parsed)) return(as_tibble(parsed))
  if (is.list(parsed) && "items" %in% names(parsed) && is.data.frame(parsed$items)) {
    return(as_tibble(parsed$items))
  }
  if (is.list(parsed) && length(parsed) == 0) return(tibble())
  stop("Beklenmeyen JSON yapısı alındı. Üst alanlar: ", paste(names(parsed), collapse = ", "), call. = FALSE)
}

# 3) Kategorileri çek (bağlantı testi)
cat("\n=== EVDS3 Bağlantı & Kategori Testi ===\n")
cats <- evds_get("categories/type=json")
cat(sprintf("OK! Toplam %d kategori alındı.\n", nrow(cats)))
cat("Kategori sütunları:", paste(names(cats), collapse = ", "), "\n")
write_csv(cats, "pipeline/tmp/evds_categories.csv")

# 4) Tüm veri gruplarını çek (mode=0 başarısız olursa kategori bazlı mode=2'ye düşer)
cat("\n=== Veri Grupları Çekiliyor ===\n")
groups <- tryCatch(
  evds_get("datagroups/mode=0&type=json"),
  error = function(e) {
    cat("mode=0 desteklenmedi, kategori bazlı mode=2 ile devam ediliyor...\n")
    cat_ids <- unique(na.omit(pick_col(cats, c("CATEGORY_ID", "categoryId", "ID"))))
    map_dfr(cat_ids, function(cid) {
      Sys.sleep(0.25)
      tryCatch(
        evds_get(paste0("datagroups/mode=2&code=", utils::URLencode(cid, reserved = TRUE), "&type=json")),
        error = function(e2) tibble()
      )
    })
  }
)

if (nrow(groups) == 0) stop("Hiç veri grubu alınamadı.", call. = FALSE)
cat(sprintf("OK! Toplam %d veri grubu alındı.\n", nrow(groups)))

groups_clean <- tibble(
  group_code = pick_col(groups, c("DATAGROUP_CODE", "datagroupCode", "CODE")),
  name_tr    = pick_col(groups, c("DATAGROUP_NAME", "DATAGROUP_NAME_TR", "NAME_TR")),
  name_en    = pick_col(groups, c("DATAGROUP_NAME_ENG", "DATAGROUP_NAME_EN", "NAME_EN")),
  freq_hint  = pick_col(groups, c("FREQUENCY_STR", "FREQUENCY")),
  start_date = pick_col(groups, c("START_DATE", "startDate")),
  end_date   = pick_col(groups, c("END_DATE", "endDate"))
) |>
  mutate(search_blob = norm_txt(paste(group_code, name_tr, name_en)))

write_csv(groups_clean, "pipeline/tmp/evds_datagroups.csv")

# 5) 10 MVP grafiğine ait anahtar kelime eşleştirme
mvp_pattern <- paste(
  c(
    "tuketici fiyat", "tufe", "price index", "cekirdek", "ozel kapsamli",
    "politika faiz", "repo", "fonlama", "bankalararasi", "mevduat faiz",
    "piyasa katilimcilari", "beklenti anket", "expectation",
    "haftalik para", "kredi", "mevduat", "kur korumali", "yabanci para mevduat",
    "reel efektif", "real effective",
    "odemeler dengesi", "cari islem", "balance of payments",
    "kapasite kullanim", "reel kesim", "guven endeks",
    "kredi karti", "banka karti", "kart harcama",
    "gayri safi", "gsyh", "gdp", "harcama yontem"
  ),
  collapse = "|"
)

matched_groups <- groups_clean |>
  filter(!is.na(group_code), str_detect(search_blob, mvp_pattern)) |>
  distinct(group_code, .keep_all = TRUE)

cat(sprintf("\nMVP anahtar kelimeleriyle eşleşen veri grubu sayısı: %d\n", nrow(matched_groups)))
write_csv(matched_groups |> select(-search_blob), "pipeline/tmp/evds_matched_groups.csv")

# 6) Eşleşen grupların seri listelerini çek (güvenli üst sınır + rate-limit)
MAX_GROUPS <- 60
if (nrow(matched_groups) > MAX_GROUPS) {
  cat(sprintf("Uyarı: %d grup eşleşti. İstek limitini korumak için ilk %d grup taranacak.\n",
              nrow(matched_groups), MAX_GROUPS))
  cat("Tam listeyi pipeline/tmp/evds_matched_groups.csv içinden görüp mvp_pattern'i daraltabilirsin.\n")
  matched_groups <- slice_head(matched_groups, n = MAX_GROUPS)
}

cat("\n=== Eşleşen Grupların Serileri İndiriliyor ===\n")
series_list <- map_dfr(seq_len(nrow(matched_groups)), function(i) {
  g <- matched_groups$group_code[i]
  Sys.sleep(0.35)
  res <- tryCatch(
    evds_get(paste0("serieList/code=", utils::URLencode(g, reserved = TRUE), "&type=json")),
    error = function(e) {
      message(sprintf("  [ATLANDI] %s: %s", g, conditionMessage(e)))
      tibble()
    }
  )
  if (nrow(res) == 0) return(tibble())
  tibble(
    group_code = g,
    group_tr   = matched_groups$name_tr[i],
    serie_code = pick_col(res, c("SERIE_CODE", "serieCode", "CODE")),
    serie_tr   = pick_col(res, c("SERIE_NAME", "SERIE_NAME_TR", "NAME_TR")),
    serie_en   = pick_col(res, c("SERIE_NAME_ENG", "SERIE_NAME_EN", "NAME_EN")),
    freq       = pick_col(res, c("FREQUENCY_STR", "FREQUENCY")),
    start_date = pick_col(res, c("START_DATE", "startDate")),
    end_date   = pick_col(res, c("END_DATE", "endDate"))
  )
})

write_csv(series_list, "pipeline/tmp/evds_candidates.csv")
cat(sprintf("\nTamamlandı! %d aday seri yazıldı -> pipeline/tmp/evds_candidates.csv\n", nrow(series_list)))

# 7) Hızlı veri çekim testi (tek seri)
test_series_fetch <- function(serie_code, start_date = "01-01-2025", end_date = format(Sys.Date(), "%d-%m-%Y")) {
  path <- sprintf("series=%s&startDate=%s&endDate=%s&type=json",
                  utils::URLencode(serie_code, reserved = TRUE), start_date, end_date)
  evds_get(path)
}

cat("\nÖrnek doğrulama testi için R konsolunda çalıştırabilirsin:\n")
cat("  df <- test_series_fetch('BURAYA_BULUNAN_SERI_KODU')\n")
cat("  tail(df, 5)\n")