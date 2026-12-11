"use client";

import { useCallback, useRef, useState, type CSSProperties } from "react";
import { ablegen } from "@/lib/bewegung/ablegen";
import { GESCHAFFT_ZIEL, LIEGEN_MS, geschafftAblegen, geschafftEntfernen, useGeschafft } from "@/lib/aufgaben-geschafft";
import { abstandText, semesterLinie, type LinienEintrag } from "@/lib/semester-linie";
import type { SemesterTermine } from "@/lib/semester";
import { berlinTageZwischen } from "@/lib/zeit";
import { bewegungReduziert } from "@/lib/personalisierung-store";
import { meldung } from "@/components/meldung";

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

const ART_TEXT = { ABGABE: "Abgabe", PRUEFUNG: "Prüfung" } as const;
const terminFormat = new Intl.DateTimeFormat("de-DE", { weekday: "short", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", timeZone: "Europe/Berlin" });

/** Springt zur Zeile in der Liste darunter und hebt sie kurz hervor. */
function zurZeile(e: LinienEintrag) {
  const zeile = document.getElementById(`aufgabe-${e.quelle}-${e.id}`);
  if (!zeile) {
    meldung("Dieser Eintrag steht in der gewählten Ansicht nicht in der Liste.", "hinweis");
    return;
  }
  const ruhig = bewegungReduziert() || window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  zeile.scrollIntoView({ behavior: ruhig ? "auto" : "smooth", block: "center" });
  zeile.querySelector<HTMLElement>("input, button")?.focus({ preventScroll: true });
  zeile.classList.remove("aufgabe-hervor");
  void zeile.getBoundingClientRect().width;
  zeile.classList.add("aufgabe-hervor");
  window.setTimeout(() => zeile.classList.remove("aufgabe-hervor"), 1800);
}

/**
 * Paket 7: Semester-Linie. Links heute, rechts das Ende des Prüfungszeitraums. Nur Abgaben und Prüfungen in ihren
 * Signalfarben, dichte Punkte mit Zahl. Maus: Karte beim Darüberfahren, Klick springt zur Zeile.
 * Tippen und Tastatur: Karte öffnen, darin zur Zeile springen.
 */
export function AufgabenSemester({
  eintraege,
  faecher,
  termine,
  jetzt,
}: {
  eintraege: LinienEintrag[];
  faecher: { id: string; name: string }[];
  termine: SemesterTermine | null;
  jetzt: Date;
}) {
  const linie = semesterLinie(eintraege, jetzt, termine);
  const [offen, setOffen] = useState<number | null>(null);
  const zeiger = useRef<string>("mouse");
  const fachName = (id: string | null) => faecher.find((f) => f.id === id)?.name ?? null;
  const tage = (e: LinienEintrag) => berlinTageZwischen(jetzt, new Date(e.termin));
  const beschreibung = (e: LinienEintrag) =>
    [ART_TEXT[e.art], e.titel, fachName(e.fachId), terminFormat.format(new Date(e.termin)), e.raum, abstandText(tage(e))].filter(Boolean).join(", ");

  if (linie.leer) {
    return (
      <section className="ag-semester" aria-labelledby="ag-semester-titel">
        <h2 id="ag-semester-titel" className="ag-semester-zeile">
          Semester-Linie
        </h2>
        <p className="ag-leer">{termine ? "Das Semester ist vorbei. Mit dem nächsten Semester füllt sich die Linie wieder." : "Ohne Semesterzeiten gibt es noch keine Linie."}</p>
      </section>
    );
  }

  const { punkte, marken, pruefungszeit, naechstePruefung } = linie;
  return (
    <section className="ag-semester" aria-labelledby="ag-semester-titel">
      <h2 id="ag-semester-titel" className="ag-semester-zeile">
        {naechstePruefung ? (
          <>
            Nächste Prüfung: <strong>{naechstePruefung.eintrag.titel}</strong> {abstandText(naechstePruefung.tage)}
          </>
        ) : (
          "Bis zum Semesterende ist keine Prüfung eingetragen."
        )}
        <span className="sr-only">
          . Semester-Linie bis {terminFormat.format(new Date(`${linie.endeDatum}T12:00:00Z`)).split(",").slice(0, 2).join(",")}:{" "}
          {eintraege.length === 0 ? "keine Abgaben und Prüfungen" : `${punkte.reduce((s, p) => s + p.eintraege.length, 0)} Abgaben und Prüfungen`}
        </span>
      </h2>
      <div
        className="ag-semester-band"
        onMouseLeave={() => zeiger.current === "mouse" && setOffen(null)}
        onBlur={(ev) => {
          if (!ev.currentTarget.contains(ev.relatedTarget as Node | null)) setOffen(null);
        }}
        onKeyDown={(ev) => {
          if (ev.key === "Escape") setOffen(null);
        }}
      >
        {pruefungszeit && (
          <div className="ag-semester-pruefungszeit" style={{ "--von": pruefungszeit.von, "--bis": pruefungszeit.bis } as CSSProperties} aria-hidden="true" />
        )}
        <div className="ag-woche-spur" aria-hidden="true" />
        <ul className="ag-semester-punkte">
          {punkte.map((p, i) => {
            const einzeln = p.eintraege.length === 1;
            return (
              <li key={`${p.eintraege[0].quelle}-${p.eintraege[0].id}`} className="ag-semester-ort" style={{ "--lage": p.lage } as CSSProperties}>
                <button
                  type="button"
                  className={`ag-semester-punkt ${p.art.toLowerCase()}${einzeln ? "" : " gruppe"}`}
                  aria-label={einzeln ? beschreibung(p.eintraege[0]) : `${p.eintraege.length} Einträge: ${p.eintraege.map((e) => e.titel).join(", ")}`}
                  aria-expanded={offen === i}
                  onPointerDown={(ev) => (zeiger.current = ev.pointerType)}
                  onMouseEnter={() => setOffen(i)}
                  onFocus={() => setOffen(i)}
                  onClick={() => {
                    if (einzeln && zeiger.current === "mouse") zurZeile(p.eintraege[0]);
                    else setOffen(offen === i && zeiger.current !== "mouse" ? null : i);
                    zeiger.current = "mouse";
                  }}
                >
                  {einzeln ? null : <span className="zahl">{p.eintraege.length}</span>}
                </button>
                {offen === i && (
                  <div className="ag-semester-karte">
                    <ul>
                      {p.eintraege.map((e) => (
                        <li key={`${e.quelle}-${e.id}`}>
                          <button type="button" className="ag-semester-eintrag" onClick={() => zurZeile(e)}>
                            <span className="ag-semester-kopf">
                              <span className={`aufgabe-art ${e.art === "ABGABE" ? "abgabe" : "pruefung"}`}>{ART_TEXT[e.art]}</span>
                              {fachName(e.fachId) && <span className="ag-semester-fach">{fachName(e.fachId)}</span>}
                            </span>
                            <strong>{e.titel}</strong>
                            <span className="ag-semester-meta">
                              {terminFormat.format(new Date(e.termin))}
                              {e.raum ? `, ${e.raum}` : ""}, {abstandText(tage(e))}
                            </span>
                          </button>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      </div>
      <div className="ag-semester-marken" aria-hidden="true">
        <span className="ag-semester-heute">heute</span>
        {marken.map((m) => (
          <span key={`${m.art}-${m.text}`} className={`ag-semester-marke ${m.art}`} style={{ "--lage": m.lage } as CSSProperties}>
            {m.text}
          </span>
        ))}
      </div>
    </section>
  );
}
