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
  subsets: ["latin", "latin-ext"],
});
const tickend = Atkinson_Hyperlegible_Mono({
  variable: "--font-tickend",
  subsets: ["latin"],
  preload: false,
});

// Nur zum Vergleich in der Vorschau: ?grundton=neutral schaltet den neutralen Grundton ein (DESIGN.md Abschnitt 2)
const grundtonSkript =
  process.env.NEXT_PUBLIC_VERCEL_ENV === "production"
    ? ""
    : `try { var g = new URLSearchParams(location.search).get("grundton"); if (g) sessionStorage.setItem("universe-grundton", g); g = sessionStorage.getItem("universe-grundton"); if (g === "neutral") document.documentElement.setAttribute("data-grundton", "neutral"); } catch (e) {}`;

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
    { media: "(prefers-color-scheme: dark)", color: "#0a0907" },
  ],
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="de"
      data-erscheinen="kaesten"
      suppressHydrationWarning
      className={`${schrift.variable} ${tickend.variable}`}
    >
      <body>
        {/* Vor dem ersten Zeichnen: zweiter Hub der geteilten Ansicht ohne Sidebar, eingeklappte Sidebar.
            data-erscheinen="kaesten": nach dem Neuladen kommen die Kästen nacheinander (nur CSS), danach nie wieder. */}
        <Script id="geteilte-ansicht" strategy="beforeInteractive">
          {`if (window.name === ${JSON.stringify(FRAME_NAME)}) document.documentElement.setAttribute("data-eingebettet", "");
try { if (localStorage.getItem("uniwars-sidebar-eingeklappt") === "1") document.documentElement.setAttribute("data-sidebar-eingeklappt", ""); } catch (e) {}
${grundtonSkript}
setTimeout(function () { if (document.documentElement.getAttribute("data-erscheinen") === "kaesten") document.documentElement.removeAttribute("data-erscheinen"); }, 900);`}
        </Script>
        {children}
        <AnalyticsBanner />
        <ServiceWorkerAnmelden />
      </body>
    </html>
  );
}
