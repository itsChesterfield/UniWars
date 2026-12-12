"use client";

import { useSyncExternalStore } from "react";
import { ablehnen, einwilligen, einwilligungsStatus, einwilligungAbonnieren, type Einwilligung } from "@/lib/analytics";

export function AnalyticsEinstellung() {
  const gespeichert = useSyncExternalStore<Einwilligung>(einwilligungAbonnieren, einwilligungsStatus, () => "pending");
  const erlaubt = gespeichert === "granted";

  function umschalten() {
    if (erlaubt) {
      ablehnen();
    } else {
      einwilligen();
    }
  }

  return (
    <div className="einst-zeile">
      <span>
        Nutzungsanalyse
        <small>
          PostHog kann Nutzung und Fehler deinem Konto zuordnen.{" "}
          <a className="link" href="/datenschutz#nutzungsanalyse" target="_blank" rel="noopener noreferrer">Mehr erfahren</a>
        </small>
      </span>
      <button type="button" className="schalter" role="switch" aria-checked={erlaubt} aria-label="Nutzungsanalyse" onClick={umschalten} />
    </div>
  );
}
