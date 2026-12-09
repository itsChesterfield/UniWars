"use client";

import type { CSSProperties } from "react";
import { FACH_TOENE, fachFarbe, fachTon, fachTonName } from "@/lib/fach-farben";

/**
 * FEA-163 Paket 1: Fachfarbe aus den acht festen Tönen wählen (DESIGN.md Abschnitt 2, kein freier Farbwähler).
 * Echte Radio-Knöpfe: Pfeiltasten wechseln den Ton, der Screenreader liest den Namen vor.
 * Gespeichert wird der Hex-Wert des Tons; eine alte freie Farbe markiert den nächsten Ton.
 */
export function FachFarbWahl({
  wert,
  onWahl,
  name = "fach-farbe",
  beschriftung = "Farbe",
}: {
  wert: string | null;
  onWahl: (hex: string) => void;
  name?: string;
  beschriftung?: string;
}) {
  const gewaehlt = fachTon(wert);
  return (
    <fieldset className="farb-wahl">
      <legend>{beschriftung}</legend>
      <div className="farb-wahl-felder">
        {FACH_TOENE.map((t) => (
          <label key={t.name} className="farb-wahl-feld" style={{ "--ton": fachFarbe(t.wert) } as CSSProperties}>
            <input
              type="radio"
              name={name}
              value={t.wert}
              checked={gewaehlt === t.name}
              onChange={() => onWahl(t.wert)}
              aria-label={fachTonName(t.name)}
            />
            <span aria-hidden="true" />
          </label>
        ))}
      </div>
    </fieldset>
  );
}
