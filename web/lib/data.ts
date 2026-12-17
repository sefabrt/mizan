import fs from "node:fs";
import path from "node:path";
import type { ChartPayload, Manifest } from "./types";

const DATA_DIR = path.join(process.cwd(), "public", "data");

export function getManifest(): Manifest {
  const raw = fs.readFileSync(path.join(DATA_DIR, "manifest.json"), "utf8");
  return JSON.parse(raw) as Manifest;
}

export function getChartByFile(file: string): ChartPayload {
  const raw = fs.readFileSync(path.join(DATA_DIR, file), "utf8");
  return JSON.parse(raw) as ChartPayload;
}

export function getAllCharts(): ChartPayload[] {
  const manifest = getManifest();
  return manifest.charts.map((c) => getChartByFile(c.file));
}

export function getChartBySlug(slug: string): ChartPayload | undefined {
  const manifest = getManifest();
  const entry = manifest.charts.find((c) => c.slug === slug);
  if (!entry) return undefined;
  return getChartByFile(entry.file);
}