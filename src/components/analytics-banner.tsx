"use client";

import { useSyncExternalStore } from "react";
import { ablehnen, einwilligen, einwilligungsStatus, einwilligungAbonnieren, type Einwilligung } from "@/lib/analytics";

export function AnalyticsBanner() {
  const status = useSyncExternalStore<Einwilligung>(einwilligungAbonnieren, einwilligungsStatus, () => "granted");

  if (status !== "pending") return null;

  return (
    <div className="analytics-banner" role="dialog" aria-label="Einwilligung zur Nutzungsanalyse">
      <p>
        Dürfen wir mit PostHog erfassen, wie du UniVerse nutzt und wo Fehler auftreten? Dafür speichern
        wir Daten im Browser und können deine Konto-ID und deinen Anzeigenamen übermitteln. Du kannst
        deine Wahl in den Einstellungen ändern.{" "}
        <a className="link" href="/datenschutz#nutzungsanalyse" target="_blank" rel="noopener noreferrer">Mehr zur Nutzungsanalyse</a>
      </p>
      <div className="analytics-banner-knoepfe">
        <button
          type="button"
          className="knopf neben klein"
          onClick={() => {
            einwilligen();
          }}
        >
          Einverstanden
        </button>
        <button
          type="button"
          className="knopf neben klein"
          onClick={() => {
            ablehnen();
          }}
        >
          Ablehnen
        </button>
      </div>
    </div>
  );
}
