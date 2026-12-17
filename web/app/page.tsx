import { getAllCharts, getManifest } from "@/lib/data";
import { Masthead } from "@/components/Masthead";
import { HomeDashboard } from "@/components/HomeDashboard";
import { Footer } from "@/components/Footer";

export default function HomePage() {
  const manifest = getManifest();
  const charts = getAllCharts();

  return (
    <div className="flex min-h-screen flex-col">
      <Masthead manifest={manifest} />
      <div className="flex-1">
        <HomeDashboard manifest={manifest} charts={charts} />
      </div>
      <Footer manifest={manifest} />
    </div>
  );
}