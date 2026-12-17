# ==============================================================================
# 01_fetch_evds.R
# Amaç: pipeline/catalog.yaml içindeki doğrulanmış EVDS3 serilerini güvenli
#       parçalama (chunking) ve hız limiti ile çekip pipeline/tmp/raw/ altına
#       kaydetmek ve birim/işaret/kapsam doğrulama raporu (fetch_audit.txt) üretmek.
# ==============================================================================

required_pkgs <- c("httr2", "jsonlite", "yaml", "dplyr", "readr", "stringr", "tibble", "purrr")
missing_pkgs <- required_pkgs[!vapply(required_pkgs, requireNamespace, logical(1), quietly = TRUE)]
if (length(missing_pkgs) > 0) {
  stop("Eksik paket: ", paste(missing_pkgs, collapse = ", "),
       ". Önce install.packages(...) ile kur.", call. = FALSE)
}

suppressPackageStartupMessages({
  library(httr2)
  library(jsonlite)
  library(yaml)
  library(dplyr)
  library(readr)
  library(stringr)
  library(tibble)
  library(purrr)
})

if (file.exists(".Renviron")) readRenviron(".Renviron")

api_key  <- trimws(Sys.getenv("EVDS_API_KEY", unset = ""))
base_url <- sub("/+$", "", trimws(Sys.getenv("EVDS_BASE_URL", unset = "https://evds3.tcmb.gov.tr/igmevdsms-dis")))
if (!nzchar(api_key) || grepl("BURAYA_", api_key, fixed = TRUE)) {
  stop("EVDS_API_KEY bulunamadı (.Renviron dosyasını kontrol et).", call. = FALSE)
}

raw_dir <- "pipeline/tmp/raw"
dir.create(raw_dir, recursive = TRUE, showWarnings = FALSE)

cat_cfg <- yaml::read_yaml("pipeline/catalog.yaml")
default_start <- as.Date(cat_cfg$project$history_start, format = "%d-%m-%Y")
default_end   <- Sys.Date()

# Frekansa göre tarih bölme (1000 gözlem sınırının rahat altında kalır)
make_chunks <- function(start_d, end_d, freq) {
  step_days <- switch(
    freq,
    "daily"     = 365L,
    "business"  = 700L,
    "weekly"    = 1800L,
    "monthly"   = 36500L,
    "quarterly" = 36500L,
    700L
  )
  chunks <- list()
  cur <- start_d
  while (cur <= end_d) {
    nxt <- min(cur + step_days - 1L, end_d)
    chunks[[length(chunks) + 1L]] <- list(start = cur, end = nxt)
    cur <- nxt + 1L
  }
  chunks
}

evds_request <- function(path, max_tries = 3) {
  url <- paste0(base_url, "/", sub("^/+", "", path))
  for (attempt in seq_len(max_tries)) {
    res <- tryCatch({
      resp <- request(url) |>
        req_headers(key = api_key, Accept = "application/json") |>
        req_timeout(45) |>
        req_error(is_error = function(resp) FALSE) |>
        req_perform()
      list(ok = TRUE, status = resp_status(resp), body = resp_body_string(resp))
    }, error = function(e) {
      list(ok = FALSE, status = 0L, body = conditionMessage(e))
    })

    if (res$ok && res$status == 200L) {
      parsed <- jsonlite::fromJSON(res$body, simplifyDataFrame = TRUE)
      if (is.data.frame(parsed)) return(as_tibble(parsed))
      if (is.list(parsed) && "items" %in% names(parsed) && is.data.frame(parsed$items)) {
        return(as_tibble(parsed$items))
      }
      return(tibble())
    }

    if (attempt < max_tries) {
      Sys.sleep(1.5 * attempt)
    } else {
      stop(sprintf("HTTP %d | %s", res$status, substr(res$body, 1, 220)), call. = FALSE)
    }
  }
}

parse_evds_numeric <- function(x) {
  x <- trimws(as.character(x))
  x[x %in% c("", "NA", "ND", "null", "NULL", "-", ".")] <- NA_character_
  suppressWarnings(as.numeric(gsub(",", ".", x, fixed = TRUE)))
}

# Çeşitli EVDS tarih biçimlerini güvenli Date değerine çevir (günlük, haftalık, aylık, çeyreklik)
parse_evds_date <- function(x, freq) {
  x <- trimws(as.character(x))
  out <- as.Date(rep(NA_character_, length(x)))

  # dd-mm-yyyy
  m_dmy <- grepl("^\\d{2}-\\d{2}-\\d{4}$", x)
  if (any(m_dmy)) out[m_dmy] <- as.Date(x[m_dmy], format = "%d-%m-%Y")

  # yyyy-mm (aylık)
  m_ym <- grepl("^\\d{4}-\\d{1,2}$", x)
  if (any(m_ym)) out[m_ym] <- as.Date(paste0(x[m_ym], "-01"), format = "%Y-%m-%d")

  # yyyy-Qn (çeyreklik)
  m_q <- grepl("^\\d{4}-Q[1-4]$", x)
  if (any(m_q)) {
    yr <- substr(x[m_q], 1, 4)
    qn <- as.integer(substr(x[m_q], 7, 7))
    mo <- sprintf("%02d", (qn - 1L) * 3L + 1L)
    out[m_q] <- as.Date(paste0(yr, "-", mo, "-01"), format = "%Y-%m-%d")
  }

  # dd-mm-yyyy formatına uymayan yyyy-mm-dd
  m_ymd <- is.na(out) & grepl("^\\d{4}-\\d{2}-\\d{2}$", x)
  if (any(m_ymd)) out[m_ymd] <- as.Date(x[m_ymd], format = "%Y-%m-%d")

  out
}

fetch_one_series <- function(spec) {
  alias <- spec$alias
  code  <- spec$code
  freq  <- spec$freq
  s_d   <- if (!is.null(spec$start_date)) as.Date(spec$start_date, format = "%d-%m-%Y") else default_start
  e_d   <- if (!is.null(spec$end_date))   as.Date(spec$end_date, format = "%d-%m-%Y")   else default_end

  chunks <- make_chunks(s_d, e_d, freq)
  col_key <- gsub("\\.", "_", code)

  parts <- map(chunks, function(ch) {
    Sys.sleep(0.30)
    q <- sprintf(
      "series=%s&startDate=%s&endDate=%s&type=json",
      utils::URLencode(code, reserved = TRUE),
      format(ch$start, "%d-%m-%Y"),
      format(ch$end, "%d-%m-%Y")
    )
    if (!is.null(spec$evds_freq)) {
      q <- paste0(q, "&frequency=", spec$evds_freq)
    }
    if (!is.null(spec$evds_agg)) {
      q <- paste0(q, "&aggregationTypes=", spec$evds_agg)
    }
    df <- evds_request(q)
    if (nrow(df) == 0) return(tibble())
    if (nrow(df) >= 995) {
      warning(sprintf("[%s] Parça %d satır döndürdü (1000 sınırına çok yakın).", alias, nrow(df)), call. = FALSE)
    }

    val_col <- if (col_key %in% names(df)) col_key else if (code %in% names(df)) code else NA_character_
    if (is.na(val_col)) {
      stop(sprintf("[%s] Yanıtta %s sütunu yok. Gelen sütunlar: %s",
                   alias, col_key, paste(names(df), collapse = ", ")), call. = FALSE)
    }
    date_col <- if ("Tarih" %in% names(df)) "Tarih" else if ("TARIH" %in% names(df)) "TARIH" else names(df)[1]

    tibble(
      raw_date = as.character(df[[date_col]]),
      date     = parse_evds_date(df[[date_col]], freq),
      value    = parse_evds_numeric(df[[val_col]])
    )
  })

  combined <- bind_rows(parts) |>
    filter(!is.na(raw_date)) |>
    distinct(raw_date, .keep_all = TRUE) |>
    arrange(date, raw_date)

  write_csv(combined, file.path(raw_dir, paste0(alias, ".csv")))
  combined
}

series_specs <- cat_cfg$series
cat(sprintf("EVDS3'ten %d seri indiriliyor...\n\n", length(series_specs)))

audit_rows <- list()
failed <- character()

for (i in seq_along(series_specs)) {
  spec <- series_specs[[i]]
  cat(sprintf("[%02d/%02d] %-22s (%s) ... ", i, length(series_specs), spec$alias, spec$code))
  res <- tryCatch(
    fetch_one_series(spec),
    error = function(e) {
      cat("HATA:", conditionMessage(e), "\n")
      failed <<- c(failed, paste0(spec$alias, " (", spec$code, "): ", conditionMessage(e)))
      NULL
    }
  )

  if (!is.null(res) && nrow(res) > 0) {
    valid <- res |> filter(!is.na(value))
    n_tot <- nrow(res)
    n_val <- nrow(valid)
    d_min <- if (n_val > 0) as.character(min(valid$date, na.rm = TRUE)) else "-"
    d_max <- if (n_val > 0) as.character(max(valid$date, na.rm = TRUE)) else "-"
    v_min <- if (n_val > 0) sprintf("%.2f", min(valid$value)) else "-"
    v_max <- if (n_val > 0) sprintf("%.2f", max(valid$value)) else "-"
    last3 <- if (n_val > 0) {
      tail_df <- tail(valid, 3)
      paste0(tail_df$raw_date, "=", sprintf("%.2f", tail_df$value), collapse = " | ")
    } else "VERI YOK"

    cat(sprintf("OK (%d gözlem, son: %s)\n", n_val, d_max))
    audit_rows[[length(audit_rows) + 1L]] <- sprintf(
      "%-22s | %-20s | n=%-4d (NA=%-4d) | %s -> %s | min=%s max=%s | son3: %s",
      spec$alias, spec$code, n_val, n_tot - n_val, d_min, d_max, v_min, v_max, last3
    )
  } else if (!is.null(res)) {
    cat("BOS (0 satır)\n")
    audit_rows[[length(audit_rows) + 1L]] <- sprintf(
      "%-22s | %-20s | BOS (0 satir)", spec$alias, spec$code
    )
  }
}

report_lines <- c(
  paste0("MIZAN EVDS3 FETCH AUDIT | Tarih: ", format(Sys.time(), "%Y-%m-%d %H:%M:%S")),
  paste0("Toplam seri: ", length(series_specs), " | Hata: ", length(failed)),
  "",
  unlist(audit_rows, use.names = FALSE)
)
if (length(failed) > 0) {
  report_lines <- c(report_lines, "", "=== HATALI SERILER ===", failed)
}

writeLines(enc2utf8(report_lines), "pipeline/tmp/fetch_audit.txt", useBytes = TRUE)
cat(sprintf("\nTamamlandı! Ham dosyalar -> %s\nDenetim raporu -> pipeline/tmp/fetch_audit.txt\n", raw_dir))
if (length(failed) > 0) {
  cat(sprintf("Dikkat: %d seri hata verdi; fetch_audit.txt sonuna bak.\n", length(failed)))
}