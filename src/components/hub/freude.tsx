"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { ERLEDIGT, mitLokalen } from "@/lib/freude";

/**
 * Freude-Moment „Aufgabe erledigt“ (Entwurf6System): lokal zuerst. Das Kästchen füllt sich, der Haken erscheint,
 * der Titel wird gestrichen, die Zeile bleibt 800 ms stehen und gleitet aus. An ihrer Stelle steht dann
 * „Rückgängig“; erst jetzt fragt sie den Server. Schlägt das fehl, kommt die Zeile zurück.
 */
export type AbhakZeile = {
  id: string;
  titel: string;
  abhakbar: boolean;
  vorne: ReactNode;
  meta: ReactNode;
  oeffnen: () => void;
};

type Phase = "erledigt" | "gleitet" | "rueck";
type Lokal = { zeile: AbhakZeile; index: number; phase: Phase };

export function AbhakListe({ zeilen, max, speichern }: { zeilen: AbhakZeile[]; max: number; speichern: (id: string, erledigt: boolean) => Promise<boolean> }) {
  const [lokal, setLokal] = useState<Record<string, Lokal>>({});
  const uhren = useRef(new Map<string, number[]>());

  useEffect(() => {
    const u = uhren.current;
    return () => u.forEach((ts) => ts.forEach((t) => window.clearTimeout(t)));
  }, []);

  const phase = (id: string, p: Phase | null) =>
    setLokal((alt) => {
      const neu = { ...alt };
      if (p === null) delete neu[id];
      else if (neu[id]) neu[id] = { ...neu[id], phase: p };
      return neu;
    });

  const stoppen = (id: string) => {
    uhren.current.get(id)?.forEach((t) => window.clearTimeout(t));
    uhren.current.delete(id);
  };

  const abhaken = (z: AbhakZeile, index: number) => {
    const fokusHier = document.activeElement?.id === `haken-${z.id}`;
    setLokal((alt) => ({ ...alt, [z.id]: { zeile: z, index, phase: "erledigt" } }));
    const bis = ERLEDIGT.fuellen + ERLEDIGT.haken + ERLEDIGT.stehen;
    const t1 = window.setTimeout(() => phase(z.id, "gleitet"), bis);
    const t2 = window.setTimeout(async () => {
      phase(z.id, "rueck");
      if (fokusHier) window.requestAnimationFrame(() => document.getElementById(`rueck-${z.id}`)?.focus());
      const ok = await speichern(z.id, true);
      if (!ok) {
        stoppen(z.id);
        phase(z.id, null);
        return;
      }
      uhren.current.set(z.id, [window.setTimeout(() => phase(z.id, null), ERLEDIGT.rueckgaengig)]);
    }, bis + ERLEDIGT.gleiten);
    uhren.current.set(z.id, [t1, t2]);
  };

  const zurueck = async (id: string) => {
    const war = lokal[id]?.phase;
    stoppen(id);
    // Vor dem Speichern genügt es, die Zeile zurückzuholen; danach muss der Server es auch wissen
    if (war === "rueck" && !(await speichern(id, false))) return;
    phase(id, null);
  };

  // Die Rückgängig-Zeile zählt nicht zu den höchstens drei Zeilen
  const rueck = Object.values(lokal).filter((l) => l.phase === "rueck").length;
  const liste = mitLokalen(zeilen, Object.values(lokal)).slice(0, max + rueck);

  return (
    <ul>
      {liste.map((z, i) => {
        const l = lokal[z.id];
        if (l?.phase === "rueck") {
          return (
            <li key={z.id} className="tisch-zeile tisch-rueck" role="status">
              <span className="tisch-haken-platz" />
              {z.vorne}
              <span className="tisch-rueck-text">{z.titel} erledigt.</span>
              <button type="button" id={`rueck-${z.id}`} className="tisch-link" onClick={() => zurueck(z.id)}>
                Rückgängig
              </button>
            </li>
          );
        }
        return (
          <li key={z.id} className={`tisch-zeile${l ? ` freude-${l.phase}` : ""}`}>
            {z.abhakbar ? (
              <button
                type="button"
                id={`haken-${z.id}`}
                className="tisch-haken"
                aria-label={l ? `${z.titel} wieder öffnen` : `${z.titel} erledigt`}
                aria-pressed={Boolean(l)}
                onClick={() => (l ? zurueck(z.id) : abhaken(z, i))}
              >
                <span>
                  <i className="tisch-haken-fuellung" />
                  <svg viewBox="0 0 16 16" aria-hidden="true">
                    <path d="M4 8.5l2.6 2.5L12 5.5" />
                  </svg>
                </span>
              </button>
            ) : (
              <span className="tisch-haken-platz" />
            )}
            {z.vorne}
            <button type="button" className="tisch-zeile-titel" onClick={z.oeffnen}>
              <span>{z.titel}</span>
            </button>
            <span className="tisch-meta">{z.meta}</span>
          </li>
        );
      })}
    </ul>
  );
}
