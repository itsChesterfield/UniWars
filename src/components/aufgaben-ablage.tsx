"use client";

import { useCallback, type CSSProperties } from "react";
import { ablegen } from "@/lib/bewegung/ablegen";
import { GESCHAFFT_ZIEL, LIEGEN_MS, geschafftAblegen, geschafftEntfernen, useGeschafft } from "@/lib/aufgaben-geschafft";
import { wochenPunkte, type Frist } from "@/lib/aufgaben-woche";

/**
 * Aufgaben „abhaken mit Gewicht“ (Aufgabe 14), Teil 1: nach dem Abhaken bleibt die Zeile kurz durchgestrichen stehen,
 * dann fliegt sie nach „Heute geschafft“ (Bewegung „Es fliegt an seinen Platz“). Nur wo `aktiv` gesetzt ist
 * (Aufgabenseite); anderswo verhalten sich die Listen wie bisher.
 */
/** Laufende Pausen bis zum Flug. Bewusst außerhalb der Komponente: lädt die Liste nach dem Abhaken neu
 * (neue Daten vom Server, neuer Schlüssel), soll die Zeile trotzdem fliegen und nicht wieder auftauchen. */
const pausen = new Map<string, number>();

export function useAblegenNachHaken(aktiv: boolean) {
  const liste = useGeschafft();
  const weg = new Set(liste.map((g) => g.schluessel));

  /** Nach dem Abhaken aufrufen. `zeile` ist die Listenzeile, die fliegt. */
  const abgehakt = useCallback(
    (zeile: Element | null, g: { schluessel: string; titel: string; meta: string; wiederOeffnen: () => void }) => {
      if (!aktiv) return;
      window.clearTimeout(pausen.get(g.schluessel));
      pausen.set(
        g.schluessel,
        window.setTimeout(() => {
          pausen.delete(g.schluessel);
          void ablegen(zeile?.isConnected ? zeile : null, document.getElementById(GESCHAFFT_ZIEL));
          geschafftAblegen({
            ...g,
            wiederOeffnen: () => {
              geschafftEntfernen(g.schluessel);
              g.wiederOeffnen();
            },
          });
        }, LIEGEN_MS),
      );
    },
    [aktiv],
  );

  /** Wieder geöffnet, bevor die Zeile geflogen ist: Flug abbrechen */
  const geoeffnet = useCallback((schluessel: string) => {
    window.clearTimeout(pausen.get(schluessel));
    pausen.delete(schluessel);
  }, []);

  return { weg: aktiv ? weg : LEER_SET, abgehakt, geoeffnet };
}

const LEER_SET: ReadonlySet<string> = new Set();

/** „Heute geschafft“: Ablage für das, was in dieser Sitzung abgehakt wurde, mit „Wieder öffnen“ */
export function HeuteGeschafft() {
  const liste = useGeschafft();
  return (
    <section className="ag-geschafft" aria-labelledby={GESCHAFFT_ZIEL}>
      <h2 id={GESCHAFFT_ZIEL} className="abschnitt-titel">
        Heute geschafft{liste.length ? <span className="zahl"> {liste.length}</span> : null}
      </h2>
      {liste.length === 0 ? (
        <p className="ag-leer">Was du abhakst, landet hier. So siehst du, was der Tag schon gebracht hat.</p>
      ) : (
        <ul className="ag-liste" aria-live="polite">
          {liste.map((g) => (
            <li key={g.schluessel}>
              <span className="ag-titel">{g.titel}</span>
              <span className="ag-meta">{g.meta}</span>
              <button type="button" className="knopf leise klein" onClick={g.wiederOeffnen}>
                Wieder öffnen
              </button>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

const TAGE = ["So", "Mo", "Di", "Mi", "Do", "Fr", "Sa"];
const EN = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

/** Wochenlinie: sieben Tage ab heute, Fristpunkte, goldene Jetzt-Linie. Nur Überblick; bedient wird in den Listen darunter. */
export function AufgabenWoche({ fristen, jetzt }: { fristen: Frist[]; jetzt: Date }) {
  const { punkte, jetztLage } = wochenPunkte(fristen, jetzt);
  const wochentag = new Intl.DateTimeFormat("en-US", { weekday: "short", timeZone: "Europe/Berlin" });
  const tage = Array.from({ length: 7 }, (_, i) => {
    const d = new Date(jetzt.getTime() + i * 86_400_000);
    return { i, name: i === 0 ? "heute" : TAGE[EN.indexOf(wochentag.format(d))] };
  });
  return (
    <section className="ag-woche" aria-labelledby="ag-woche-titel">
      <h2 id="ag-woche-titel" className="sr-only">
        Diese Woche: {punkte.length === 1 ? "eine Frist" : `${punkte.length} Fristen`} in den nächsten sieben Tagen, {punkte.filter((p) => p.art === "ueberfaellig").length} überfällig
      </h2>
      <div className="ag-woche-band" aria-hidden="true">
        <div className="ag-woche-spur" aria-hidden="true" />
        <div className="ag-woche-lauf jetzt" style={{ "--lage": jetztLage } as CSSProperties} aria-hidden="true">
          <i />
        </div>
        {punkte.map((p) => (
          <div key={`${p.typ}-${p.id}`} className={`ag-woche-lauf punkt ${p.art}`} style={{ "--lage": p.lage } as CSSProperties}>
            <i />
          </div>
        ))}
      </div>
      <ol className="ag-woche-tage" aria-hidden="true">
        {tage.map((t) => (
          <li key={t.i}>{t.name}</li>
        ))}
      </ol>
    </section>
  );
}
