"use client";

import type { ReactNode } from "react";
import { SORTIERUNGEN, klick, type Sortierung } from "@/lib/karteikarten/sortierung";

/**
 * Sortieren der Übersicht (Aufgabe 15): ein Segment, der zweite Klick auf dieselbe Art dreht um,
 * der Pfeil zeigt die Richtung. Gilt für Stapel und Quiz in jedem Band und in der Liste.
 */
export function Sortierleiste({
  wert,
  onWahl,
  mitSegment = true,
  rechts,
}: {
  wert: Sortierung;
  onWahl: (s: Sortierung) => void;
  /** Ab zwei Einträgen lohnt das Sortieren */
  mitSegment?: boolean;
  /** Platz am rechten Rand, z. B. „Neuer Stapel“, wenn der Kopf schon „Runde starten“ trägt */
  rechts?: ReactNode;
}) {
  return (
    <div className="kk-sortieren">
      {mitSegment && (
        <>
          <span className="kk-sortieren-titel" id="kk-sortieren-titel">
            Sortieren
          </span>
          <div className="segment kk-sortieren-segment" role="group" aria-labelledby="kk-sortieren-titel">
            {SORTIERUNGEN.map((s) => {
              const an = wert.art === s.art;
              const richtung = an && wert.auf ? s.auf : s.ab;
              return (
                <button key={s.art} type="button" aria-pressed={an} aria-label={`${s.name}, ${richtung}`} onClick={() => onWahl(klick(wert, s.art))}>
                  {s.name}
                  {an && (
                    <svg className={`kk-sortieren-pfeil${wert.auf ? " auf" : ""}`} width="10" height="10" viewBox="0 0 10 10" aria-hidden>
                      <path d="M5 1.5v7M2 5.5l3 3 3-3" />
                    </svg>
                  )}
                </button>
              );
            })}
          </div>
        </>
      )}
      {rechts && <span className="kk-sortieren-rechts">{rechts}</span>}
    </div>
  );
}
