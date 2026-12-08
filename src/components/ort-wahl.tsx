"use client";

import { useId, useState, useTransition } from "react";
import { standardOrtSetzen } from "@/app/settings/actions";
import type { Ort } from "@/lib/termin-status";
import { track } from "@/lib/analytics";

const ORTE: { wert: Ort; text: string }[] = [
  { wert: "PRAESENZ", text: "Präsenz" },
  { wert: "ONLINE", text: "Online" },
];

/** FEA-130: Präsenz oder Online als Radiogruppe (Formular, Foto-Import). */
export function OrtWahl({ wert, setzen, legende = "Ort", deaktiviert = false }: { wert: Ort; setzen: (ort: Ort) => void; legende?: string; deaktiviert?: boolean }) {
  const name = useId();
  return (
    <fieldset className="ts-wahl" disabled={deaktiviert}>
      <legend>{legende}</legend>
      {ORTE.map((o) => (
        <label key={o.wert}>
          <input type="radio" name={name} value={o.wert} checked={wert === o.wert} onChange={() => setzen(o.wert)} />
          {o.text}
        </label>
      ))}
    </fieldset>
  );
}

/** Standard-Ort aus den Einstellungen: speichert jede Wahl sofort (Einrichtung, Einstellungen). */
export function StandardOrtWahl({
  start,
  legende,
  quelle,
  onGesetzt,
}: {
  start: Ort;
  legende: string;
  quelle: "einrichtung" | "einstellungen";
  /** Nach dem Speichern: der neue Standard-Ort */
  onGesetzt?: (ort: Ort) => void;
}) {
  const [wert, setWert] = useState<Ort>(start);
  const [meldung, setMeldung] = useState<{ ok: boolean } | null>(null);
  const [laeuft, starten] = useTransition();

  function setzen(neu: Ort) {
    const alt = wert;
    setWert(neu);
    setMeldung(null);
    starten(async () => {
      const ergebnis = await standardOrtSetzen(neu).catch(() => ({ ok: false }));
      if (!ergebnis.ok) setWert(alt);
      else {
        track("standard_ort_gesetzt", { ort: neu, quelle });
        onGesetzt?.(neu);
      }
      setMeldung(ergebnis);
    });
  }

  return (
    <div className="ort-wahl" aria-busy={laeuft}>
      <OrtWahl wert={wert} setzen={setzen} legende={legende} />
      {meldung &&
        (meldung.ok ? (
          <p className="einst-ok" role="status">
            Gespeichert.
          </p>
        ) : (
          <p className="formular-fehler" role="alert">
            Speichern hat nicht geklappt.
          </p>
        ))}
    </div>
  );
}
