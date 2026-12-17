import type { Metadata } from "next";
import { Source_Serif_4, IBM_Plex_Sans, IBM_Plex_Mono } from "next/font/google";
import { LocaleProvider } from "@/lib/locale-context";
import "./globals.css";

const ftSerif = Source_Serif_4({
  subsets: ["latin", "latin-ext"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-ft-serif",
});

const ftSans = IBM_Plex_Sans({
  subsets: ["latin", "latin-ext"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-ft-sans",
});

const ftMono = IBM_Plex_Mono({
  subsets: ["latin", "latin-ext"],
  weight: ["400", "500"],
  variable: "--font-ft-mono",
});

export const metadata: Metadata = {
  title: "Mizan — Türkiye Makroekonomik Analitik",
  description:
    "TCMB EVDS3 verileriyle oluşturulmuş açık erişimli, editöryal Türkiye makroekonomi gözlem platformu.",
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html
      lang="tr"
      className={`${ftSerif.variable} ${ftSans.variable} ${ftMono.variable}`}
    >
      <body suppressHydrationWarning className="min-h-screen bg-ft-paper font-sans text-ft-ink selection:bg-ft-claret selection:text-white">
        <LocaleProvider>{children}</LocaleProvider>
      </body>
    </html>
  );
}