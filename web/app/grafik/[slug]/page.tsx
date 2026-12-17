import { notFound } from "next/navigation";
import { getChartBySlug, getManifest } from "@/lib/data";
import { Masthead } from "@/components/Masthead";
import { InteractiveChart } from "@/components/InteractiveChart";
import { Footer } from "@/components/Footer";

export const dynamicParams = false;

export function generateStaticParams() {
  const manifest = getManifest();
  return manifest.charts.map((c) => ({ slug: c.slug }));
}

export default async function ChartDetailPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const manifest = getManifest();
  const chart = getChartBySlug(slug);

  if (!chart) notFound();

  const mod = manifest.modules.find((m) => m.id === chart.module);
  const moduleTitle = mod ? mod.title : { tr: "Gösterge", en: "Indicator" };

  return (
    <div className="flex min-h-screen flex-col">
      <Masthead manifest={manifest} />
      <div className="flex-1">
        <InteractiveChart chart={chart} moduleTitle={moduleTitle} />
      </div>
      <Footer manifest={manifest} />
    </div>
  );
}