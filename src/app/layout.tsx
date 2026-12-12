import type { Metadata, Viewport } from "next";
import { Atkinson_Hyperlegible_Mono, Atkinson_Hyperlegible_Next } from "next/font/google";
import "./globals.css";
import Script from "next/script";
import { AnalyticsBanner } from "@/components/analytics-banner";
import { ServiceWorkerAnmelden } from "@/components/service-worker-anmelden";
import { FRAME_NAME } from "@/lib/geteilte-ansicht";

// DESIGN.md Abschnitt 3: eine Familie. Atkinson Hyperlegible Next für alles (mit tnum),
// Atkinson Hyperlegible Mono nur für tickende Zahlen; darum ohne Vorladen.
const schrift = Atkinson_Hyperlegible_Next({
  variable: "--font-body",
  adjustFontFallback: false,
  fallback: ["Atkinson Ersatz", "Arial", "sans-serif"],
  subsets: ["latin", "latin-ext"],
});
const tickend = Atkinson_Hyperlegible_Mono({
  variable: "--font-tickend",
  adjustFontFallback: false,
  fallback: ["Atkinson Mono Ersatz", "monospace"],
  subsets: ["latin"],
  preload: false,
});

export const metadata: Metadata = {
  title: "UniVerse",
  description: "UniVerse: dein Studium an einem Ort. Aufgaben, Unterlagen und Lernen, ruhig geordnet.",
  // Installierbare App: auf dem iPhone ohne Browserleiste starten (Manifest in app/manifest.ts, Symbol in app/apple-icon.png)
  appleWebApp: { capable: true, title: "UniVerse", statusBarStyle: "default" },
};

// Farbe der Statusleiste vor dem ersten Zeichnen: `--rahmen` beider Designs (DESIGN.md Abschnitt 2); danach setzt DesignRahmen das gewählte Design
export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#efefec" },
    { media: "(prefers-color-scheme: dark)", color: "#08090a" },
  ],
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="de"
      suppressHydrationWarning
      className={`${schrift.variable} ${tickend.variable}`}
    >
      <body>
        {/* Vor dem ersten Zeichnen: zweiter Hub der geteilten Ansicht ohne Sidebar, eingeklappte Sidebar. */}
        <Script id="geteilte-ansicht" strategy="beforeInteractive">
          {`if (window.name === ${JSON.stringify(FRAME_NAME)}) document.documentElement.setAttribute("data-eingebettet", "");
try { if (localStorage.getItem("uniwars-sidebar-eingeklappt") === "1") document.documentElement.setAttribute("data-sidebar-eingeklappt", ""); } catch (e) {}`}
        </Script>
        {children}
        <AnalyticsBanner />
        <ServiceWorkerAnmelden />
      </body>
    </html>
  );
}
