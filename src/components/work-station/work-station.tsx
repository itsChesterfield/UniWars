"use client";

import { fachFarbe } from "@/lib/fach-farben";
import { useEffect, useRef, useState, useSyncExternalStore, type CSSProperties } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { useFokusraum } from "@/lib/fokusraum-store";
import { arbeitszeitLaden, einstellungenSpeichern, type Arbeitszeit } from "@/app/(hubs)/work-station/actions";
import { Icon } from "@/components/nav-icon";
import { Zustand } from "@/components/zustand";
import { sitzungMelden } from "@/components/work-station/timer-waechter";
import {
  MODUS_NAME,
  WS_GRENZEN,
  alsUhr,
  dauerText,
  einstellungenAnwenden,
  pausieren,
  anzeigeZeit,
  flowBeenden,
  flowSetzen,
  istFlow,
  restzeit,
  startZustand,
  starten,
  ueberspringen,
  zuruecksetzen,
  klickMinuten,
  kreisStand,
  zugMinuten,
  stellBereich,
  type AufgabeTyp,
  type FokusAufgabe,
  type TimerZustand,
  type WsEinstellungen,
} from "@/lib/work-station/timer";
import { SITZUNG_GESPEICHERT_EVENT, timerLesen, timerSchreiben, useJetzt, useTimerZustand } from "@/lib/work-station/timer-store";
import { benachrichtigungErfragen } from "@/lib/work-station/ton";
import type { FachVorschlag } from "@/lib/work-station/kontext";
import type { FachOption } from "@/lib/fach-option";
import { track } from "@/lib/analytics";
import { Bereichskopf } from "@/components/hubs/bereichskopf";
import { ablegen } from "@/lib/bewegung/ablegen";
import { rundenLesen, rundenMeta, rundenSchluessel, type ZielErgebnis, type ZielRunde } from "@/lib/work-station/runden";

export type TagesEintrag = { fachId: string | null; name: string; farbe: string | null; minuten: number };

/** Offene Aufgabe zur Auswahl: Abgabe/Frist, Gruppenarbeit, To-do oder Prüfungsvorbereitung */
export type AufgabeOption = { typ: AufgabeTyp; id: string; titel: string; fachId: string | null; gruppe: string; wann: string | null };

const GRUPPEN_REIHE = ["Abgaben und Fristen", "Gruppenarbeiten", "To-dos", "Prüfungsvorbereitung"];

/** Bisherige Arbeitszeit an der gewählten Aufgabe, bei Gruppenarbeit je Person */
function BisherGearbeitet({ aufgabe }: { aufgabe: FokusAufgabe }) {
  const [liste, setListe] = useState<{ fuer: string; zeiten: Arbeitszeit[] } | null>(null);
  const schluessel = `${aufgabe.typ}:${aufgabe.id}`;
  useEffect(() => {
    let aktuell = true;
    const laden = () =>
      arbeitszeitLaden({ typ: aufgabe.typ, id: aufgabe.id })
        .then((zeiten) => aktuell && setListe({ fuer: schluessel, zeiten }))
        .catch(() => undefined);
    void laden();
    window.addEventListener(SITZUNG_GESPEICHERT_EVENT, laden);
    return () => {
      aktuell = false;
      window.removeEventListener(SITZUNG_GESPEICHERT_EVENT, laden);
    };
  }, [aufgabe.typ, aufgabe.id, schluessel]);
  // Solange noch geladen wird (oder das Laden scheitert), nichts behaupten
  if (liste?.fuer !== schluessel) return null;
  const zeiten = liste.zeiten;
  const gesamt = zeiten.reduce((n, z) => n + z.minuten, 0);
  if (!gesamt) return <p className="ws-bisher">Noch keine Fokuszeit für diese Aufgabe.</p>;
  return (
    <p className="ws-bisher">
      Bisher <b className="zahl">{dauerText(gesamt)}</b>
      {zeiten.length > 1 && (
        <span className="ws-bisher-personen">
          {zeiten.map((z) => (
            <span key={z.userId}>
              {z.name} <span className="zahl">{dauerText(z.minuten)}</span>
            </span>
          ))}
        </span>
      )}
    </p>
  );
}

const HILFE_GESEHEN = "universe-ws-hilfe";
const hilfeAbonnieren = (h: () => void) => {
  window.addEventListener("storage", h);
  return () => window.removeEventListener("storage", h);
};
const hilfeLesen = () => {
  try {
    return localStorage.getItem(HILFE_GESEHEN) === "1";
  } catch {
    return false;
  }
};

/** Runden des Tages mit Ziel (nur in diesem Browser, bis die Datenbank sie speichert) */
const RUNDEN_EVENT = "universe-ws-runden";
const rundenAbonnieren = (h: () => void) => {
  window.addEventListener(RUNDEN_EVENT, h);
  window.addEventListener("storage", h);
  return () => {
    window.removeEventListener(RUNDEN_EVENT, h);
    window.removeEventListener("storage", h);
  };
};
const rundenRoh = () => {
  try {
    return localStorage.getItem(rundenSchluessel(new Date()));
  } catch {
    return null;
  }
};
function rundeSpeichern(runde: ZielRunde) {
  try {
    const schluessel = rundenSchluessel(new Date(runde.um));
    localStorage.setItem(schluessel, JSON.stringify([...rundenLesen(localStorage.getItem(schluessel)), runde]));
  } catch {
    // ohne Speicher bleibt nur die Lernzeit
  }
  window.dispatchEvent(new Event(RUNDEN_EVENT));
}

const ZIEL_ANTWORTEN: { ergebnis: ZielErgebnis; text: string; klasse: string }[] = [
  { ergebnis: "ja", text: "Ja", klasse: "knopf haupt" },
  { ergebnis: "teilweise", text: "Teilweise", klasse: "knopf neben" },
  { ergebnis: "nein", text: "Noch nicht", klasse: "knopf leise" },
];

const RADIUS = 108;
const UMFANG = 2 * Math.PI * RADIUS;

export function WorkStation({
  einstellungen,
  faecher,
  vorschlag,
  heute,
  heuteFehler = false,
  aufgaben = [],
  startAufgabe = null,
}: {
  einstellungen: WsEinstellungen;
  faecher: FachOption[];
  vorschlag: FachVorschlag | null;
  heute: TagesEintrag[];
  /** Lernzeit von heute ließ sich nicht laden; der Timer läuft trotzdem */
  heuteFehler?: boolean;
  aufgaben?: AufgabeOption[];
  /** Aus dem Aufgaben-Detail „Fokus starten“: diese Aufgabe vorauswählen */
  startAufgabe?: AufgabeOption | null;
}) {
  const router = useRouter();
  const gespeichert = useTimerZustand();
  // Solange nichts gestartet wurde, gilt der Vorschlag aus Stundenplan/Deadlines (WS-02).
  const zustand: TimerZustand = gespeichert ?? startZustand(einstellungen, vorschlag?.fachId ?? null);
  const jetzt = useJetzt(zustand.laeuft);
  const rest = restzeit(zustand, jetzt);
  const flow = istFlow(zustand);
  /** Was die Uhr zeigt: Restzeit oder im Flow die bisherige Zeit */
  const uhr = anzeigeZeit(zustand, jetzt);
  const [einstellungenOffen, setEinstellungenOffen] = useState(false);
  // Ende einer Fokusphase (Bewegung): der Kreis schließt sich als Lichtspur, ein Haken zeichnet sich.
  // Nicht beim Überspringen oder Zurücksetzen; `n` zählt die Abschlüsse und startet die Zeichnung neu.
  const [abschluss, setAbschluss] = useState({ modus: zustand.modus, runden: zustand.erledigteRunden, n: 0, still: false });
  if (zustand.modus !== abschluss.modus || zustand.erledigteRunden !== abschluss.runden) {
    const fertig = abschluss.modus === "fokus" && zustand.modus !== "fokus" && !abschluss.still;
    setAbschluss({ modus: zustand.modus, runden: zustand.erledigteRunden, n: abschluss.n + (fertig ? 1 : 0), still: false });
  }
  const kreisRef = useRef<HTMLDivElement>(null);
  /** Laufender Zug am Kreis: letzter Winkel und ungerundete Minuten */
  const zug = useRef<{ winkel: number; roh: number } | null>(null);
  const speicherTimer = useRef<number | null>(null);
  const raumWahl = useFokusraum();
  const zielFrageRef = useRef<HTMLElement>(null);
  const rundenZielRef = useRef<HTMLHeadingElement>(null);
  const rundenRohWert = useSyncExternalStore(rundenAbonnieren, rundenRoh, () => null);
  const runden = rundenLesen(rundenRohWert);

  // „Fokus starten“ aus dem Aufgaben-Detail: Aufgabe übernehmen, mit den eigenen Einstellungen
  useEffect(() => {
    if (!startAufgabe) return;
    const basis = timerLesen() ?? startZustand(einstellungen, startAufgabe.fachId ?? vorschlag?.fachId ?? null);
    timerSchreiben({
      ...basis,
      aufgabe: { typ: startAufgabe.typ, id: startAufgabe.id, titel: startAufgabe.titel },
      fachId: startAufgabe.fachId ?? basis.fachId,
    });
    router.replace("/work-station", { scroll: false });
  }, [startAufgabe, einstellungen, vorschlag, router]);

  // Nach jeder gespeicherten Sitzung die Tagesübersicht neu laden.
  useEffect(() => {
    const neuLaden = () => router.refresh();
    window.addEventListener(SITZUNG_GESPEICHERT_EVENT, neuLaden);
    return () => window.removeEventListener(SITZUNG_GESPEICHERT_EVENT, neuLaden);
  }, [router]);

  // Die Bedienungshilfe unter dem Timer nur, bis der Timer einmal lief (Aufgabe 4, B10)
  const hilfeGespeichert = useSyncExternalStore(hilfeAbonnieren, hilfeLesen, () => false);
  const [hilfeJetzt, setHilfeJetzt] = useState(false);
  const hilfeGesehen = hilfeGespeichert || hilfeJetzt;

  function startPause() {
    if (!zustand.laeuft && !hilfeGesehen) {
      setHilfeJetzt(true);
      try {
        localStorage.setItem(HILFE_GESEHEN, "1");
      } catch {
        // ohne Speicher erscheint die Hilfe beim nächsten Besuch wieder
      }
    }
    if (zustand.laeuft) {
      timerSchreiben(pausieren(zustand, Date.now()));
      track("work_station_pausiert", { modus: zustand.modus });
    } else {
      benachrichtigungErfragen();
      timerSchreiben(starten(zustand, Date.now()));
      track("work_station_gestartet", { modus: zustand.modus, mit_fach: Boolean(zustand.fachId), fokus_minuten: zustand.einstellungen.fokus });
    }
  }

  function zuruecksetzenKlick() {
    setAbschluss((a) => ({ ...a, still: true }));
    const { zustand: neu, sitzung } = zuruecksetzen(zustand, Date.now());
    timerSchreiben(neu);
    void sitzungMelden(sitzung, zustand.fachId, zustand.modus === "fokus" ? (zustand.aufgabe ?? null) : null);
    track("work_station_zurueckgesetzt", { modus: zustand.modus });
  }

  function ueberspringenKlick() {
    setAbschluss((a) => ({ ...a, still: true }));
    const { zustand: neu, sitzung } = ueberspringen(zustand, Date.now());
    timerSchreiben(neu);
    void sitzungMelden(sitzung, zustand.fachId, zustand.modus === "fokus" ? (zustand.aufgabe ?? null) : null);
    track("work_station_uebersprungen", { modus: zustand.modus });
  }

  /** Flow beenden: ab 5 Minuten zählt die Zeit, dann folgt die Pause */
  function flowBeendenKlick() {
    const { zustand: neu, sitzung } = flowBeenden(zustand, Date.now());
    timerSchreiben(neu);
    void sitzungMelden(sitzung, zustand.fachId, zustand.aufgabe ?? null);
    track("work_station_flow_beendet", { minuten: sitzung?.minuten ?? 0 });
  }

  function artWaehlen(an: boolean) {
    timerSchreiben(flowSetzen(zustand, an));
    track("work_station_art_gewaehlt", { art: an ? "flow" : "timer" });
  }

  function fachWaehlen(fachId: string) {
    timerSchreiben({ ...zustand, fachId: fachId || null });
  }

  function zielSetzen(ziel: string) {
    timerSchreiben({ ...(timerLesen() ?? zustand), ziel: ziel.slice(0, 200) });
  }

  /** „Hast du geschafft …?“: die Antwort fliegt in die Liste „Heute“ (Bewegung „Es fliegt an seinen Platz“) */
  async function zielAntworten(ergebnis: ZielErgebnis) {
    const frage = zustand.zielFrage;
    if (!frage) return;
    track("fokus_ziel_antwort", { ergebnis });
    const flug = ablegen(zielFrageRef.current, rundenZielRef.current);
    timerSchreiben({ ...(timerLesen() ?? zustand), zielFrage: null });
    await flug;
    rundeSpeichern({ ziel: frage.ziel, fachId: frage.fachId, minuten: frage.minuten, ergebnis, um: Date.now() });
  }

  function aufgabeWaehlen(wert: string) {
    const a = aufgaben.find((x) => `${x.typ}:${x.id}` === wert);
    // Fach der Aufgabe übernehmen, damit die Lernzeit beim richtigen Fach landet
    timerSchreiben({ ...zustand, aufgabe: a ? { typ: a.typ, id: a.id, titel: a.titel } : null, fachId: a?.fachId ?? zustand.fachId });
    track("fokus_aufgabe_gewaehlt", { typ: a?.typ ?? "keine" });
  }

  // Dauer direkt am Kreis einstellen (nur solange die Phase noch nicht begonnen hat)
  const stellbar = !flow && !zustand.laeuft && zustand.restMs === zustand.dauerMs;
  const bereich = stellBereich(zustand.modus);
  const stellMinuten = zustand.einstellungen[bereich.feld];
  const stand = kreisStand(stellMinuten, bereich);
  // Flow: der Bogen zeigt die laufende Stunde, die Spur darunter die vollen Stunden
  const flowStand = kreisStand(uhr / 60_000, { ...bereich, runde: 60 });
  const kreisAnteil = flow ? (uhr > 0 ? flowStand.anteil : 0) : stellbar ? stand.anteil : zustand.dauerMs > 0 ? rest / zustand.dauerMs : 0;
  // Mehr als eine Runde eingestellt: die Spur darunter zeigt die vollen Runden
  const volleRunden = flow ? flowStand.volleRunden : stellbar ? stand.volleRunden : 0;
  const griffWinkel = kreisAnteil * 2 * Math.PI;
  const griffX = 120 + RADIUS * Math.sin(griffWinkel);
  const griffY = 120 - RADIUS * Math.cos(griffWinkel);

  function minutenSetzen(minuten: number) {
    const aktuell = timerLesen() ?? zustand;
    if (aktuell.einstellungen[bereich.feld] === minuten) return;
    timerSchreiben(einstellungenAnwenden(aktuell, { ...aktuell.einstellungen, [bereich.feld]: minuten }));
  }

  /** Winkel des Zeigers zur Kreismitte (0° oben, im Uhrzeigersinn) */
  function winkelAus(x: number, y: number): number | null {
    const r = kreisRef.current?.getBoundingClientRect();
    if (!r) return null;
    return (Math.atan2(x - (r.left + r.width / 2), -(y - (r.top + r.height / 2))) * 180) / Math.PI;
  }

  function zugStart(x: number, y: number, amGriff: boolean) {
    const winkel = winkelAus(x, y);
    if (winkel === null) return;
    const vorher = (timerLesen() ?? zustand).einstellungen[bereich.feld];
    // Druck auf den Griff ändert nichts, erst das Ziehen; ein Klick auf den Kreis setzt die Stelle
    const roh = amGriff ? vorher : klickMinuten(winkel, bereich, vorher);
    if (!amGriff) minutenSetzen(roh);
    zug.current = { winkel, roh };
  }

  function zugWeiter(x: number, y: number) {
    const winkel = winkelAus(x, y);
    if (!zug.current || winkel === null) return;
    const { roh, minuten } = zugMinuten(zug.current.roh, zug.current.winkel, winkel, bereich);
    zug.current = { winkel, roh };
    minutenSetzen(minuten);
  }

  function zugEnde() {
    if (!zug.current) return;
    zug.current = null;
    speichernSpaeter();
  }

  /** Neue Dauer als Standard merken, kurz nachdem sie feststeht */
  function speichernSpaeter() {
    if (speicherTimer.current) window.clearTimeout(speicherTimer.current);
    speicherTimer.current = window.setTimeout(() => {
      const e = (timerLesen() ?? zustand).einstellungen;
      void einstellungenSpeichern(e).catch(() => undefined);
      track("work_station_dauer_gezogen", { feld: bereich.feld, minuten: e[bereich.feld] });
    }, 600);
  }

  const gruppen = GRUPPEN_REIHE.map((g) => ({ name: g, liste: aufgaben.filter((a) => a.gruppe === g) })).filter((g) => g.liste.length);
  const gewaehlt = zustand.aufgabe && aufgaben.some((a) => a.typ === zustand.aufgabe?.typ && a.id === zustand.aufgabe?.id) ? zustand.aufgabe : null;

  const runde = (zustand.erledigteRunden % zustand.einstellungen.runden) + (zustand.modus === "fokus" ? 1 : 0);
  const gesamtHeute = heute.reduce((s, e) => s + e.minuten, 0);
  const maxMinuten = Math.max(1, ...heute.map((e) => e.minuten));
  const unberuehrt = !zustand.laeuft && rest === zustand.dauerMs;
  // Während einer laufenden Fokus-Runde tritt alles außer dem Timer zurück
  const imFokus = zustand.laeuft && zustand.modus === "fokus";
  const fachName = (id: string | null) => faecher.find((f) => f.id === id)?.name ?? null;

  return (
    <>
      <Bereichskopf
        titel="Work Station"
        zahl={gesamtHeute}
        einheit={gesamtHeute === 1 ? "Minute heute gelernt" : "Minuten heute gelernt"}
        untertitel="Konzentriert lernen. Jede Fokus-Runde zählt für deine Lernzeit."
        aktionen={
          <Link href="/work-station/raum" className="knopf neben">
            {raumWahl ? `Fokusraum: ${raumWahl.titel}` : "Fokusraum"}
          </Link>
        }
      />

      {einstellungenOffen && (
        <EinstellungenFormular
          einstellungen={zustand.einstellungen}
          onAbbrechen={() => setEinstellungenOffen(false)}
          onGespeichert={(e) => {
            timerSchreiben(einstellungenAnwenden(zustand, e));
            setEinstellungenOffen(false);
          }}
        />
      )}

      <div className="ws-raster" data-fokus={imFokus ? "an" : undefined}>
        {/* Design-Update 1.12.: Einstellen rechts als ruhige Spalte, gleich breite Felder mit Beschriftung darüber */}
        <section className="ws-sitzung" aria-labelledby="ws-sitzung-titel">
          <div className="abschnitt-kopf">
            <h2 id="ws-sitzung-titel" className="abschnitt-titel">
              Diese Sitzung
            </h2>
            {/* Dauer und Runden gehören zum Timer, nicht in den Seitenkopf */}
            <button type="button" className="knopf leise klein rechts" onClick={() => setEinstellungenOffen((o) => !o)} aria-expanded={einstellungenOffen}>
              <Icon name="einstellungen" groesse={16} />
              Dauer und Runden
            </button>
          </div>
          <label className="ws-feld">
            <span>Was schaffst du in dieser Runde?</span>
            <input
              type="text"
              value={zustand.ziel ?? ""}
              maxLength={200}
              placeholder="Zum Beispiel Kapitel 3 bis Seite 48 lesen"
              onChange={(e) => zielSetzen(e.target.value)}
            />
          </label>
          <label className="ws-feld">
            <span>Woran arbeitest du?</span>
            <select value={gewaehlt ? `${gewaehlt.typ}:${gewaehlt.id}` : ""} onChange={(e) => aufgabeWaehlen(e.target.value)}>
              <option value="">Keine bestimmte Aufgabe</option>
              {gruppen.map((g) => (
                <optgroup key={g.name} label={g.name}>
                  {g.liste.map((a) => (
                    <option key={`${a.typ}:${a.id}`} value={`${a.typ}:${a.id}`}>
                      {a.wann ? `${a.titel} (${a.wann})` : a.titel}
                    </option>
                  ))}
                </optgroup>
              ))}
            </select>
          </label>
          {gewaehlt && <BisherGearbeitet aufgabe={gewaehlt} />}
          <label className="ws-feld">
            <span>Fach</span>
            <select value={zustand.fachId ?? ""} onChange={(e) => fachWaehlen(e.target.value)}>
              <option value="">Allgemein</option>
              {faecher.map((f) => (
                <option key={f.id} value={f.id}>
                  {f.name}
                </option>
              ))}
            </select>
          </label>
          {vorschlag && !gespeichert && (
            <p className="ws-vorschlag">
              <Icon name="tipp" groesse={16} />
              {vorschlag.grund}
            </p>
          )}
        </section>

        <section className="ws-buehne" data-modus={zustand.modus} aria-label="Fokus-Timer">
          {zustand.modus === "fokus" && (
            <div className="segment ws-art" role="group" aria-label="Art des Fokus">
              <button type="button" aria-pressed={!flow} disabled={!unberuehrt && flow} onClick={() => flow && artWaehlen(false)}>
                Timer
              </button>
              <button type="button" aria-pressed={flow} disabled={!unberuehrt && !flow} onClick={() => !flow && artWaehlen(true)}>
                Flow
              </button>
            </div>
          )}

          <div
            ref={kreisRef}
            className={`ws-kreis${stellbar ? " stellbar" : ""}`}
            onPointerDown={(e) => {
              if (!stellbar) return;
              e.currentTarget.setPointerCapture(e.pointerId);
              zugStart(e.clientX, e.clientY, e.target === e.currentTarget.querySelector(".ws-griff"));
            }}
            onPointerMove={(e) => zugWeiter(e.clientX, e.clientY)}
            onPointerUp={zugEnde}
            // Touch abgebrochen (z. B. Systemgeste): Ziehen sauber beenden
            onPointerCancel={zugEnde}
            onLostPointerCapture={zugEnde}
          >
            <svg viewBox="0 0 240 240" aria-hidden>
              <circle className={`ws-kreis-spur${volleRunden > 0 ? " voll" : ""}`} cx="120" cy="120" r={RADIUS} />
              <circle
                className="ws-kreis-fortschritt"
                cx="120"
                cy="120"
                r={RADIUS}
                strokeDasharray={UMFANG}
                strokeDashoffset={UMFANG * (1 - kreisAnteil)}
              />
              {abschluss.n > 0 && <circle key={abschluss.n} className="ws-kreis-schluss" cx="120" cy="120" r={RADIUS} pathLength={100} />}
            </svg>
            {abschluss.n > 0 && (
              <svg key={abschluss.n} className="ws-haken" viewBox="-8 -8 16 16" aria-hidden>
                <path d="M-4 0.5 L-1.2 3.3 L4.4 -3.2" pathLength={1} />
              </svg>
            )}
            {stellbar && (
              <span
                className="ws-griff"
                role="slider"
                tabIndex={0}
                aria-label={`Dauer ${MODUS_NAME[zustand.modus]}`}
                aria-valuemin={bereich.min}
                aria-valuemax={bereich.max}
                aria-valuenow={stellMinuten}
                aria-valuetext={dauerText(stellMinuten)}
                style={{ left: `${(griffX / 240) * 100}%`, top: `${(griffY / 240) * 100}%` }}
                onKeyDown={(e) => {
                  const schritte: Record<string, number> = { ArrowUp: 1, ArrowRight: 1, ArrowDown: -1, ArrowLeft: -1, PageUp: 3, PageDown: -3 };
                  let neu: number | null = null;
                  if (e.key in schritte) neu = stellMinuten + schritte[e.key] * bereich.schritt;
                  else if (e.key === "Home") neu = bereich.min;
                  else if (e.key === "End") neu = bereich.max;
                  if (neu === null) return;
                  e.preventDefault();
                  minutenSetzen(Math.min(bereich.max, Math.max(bereich.min, neu)));
                  speichernSpaeter();
                }}
              />
            )}
            <div className="ws-kreis-text">
              <span className="ws-modus">{flow ? "Flow" : MODUS_NAME[zustand.modus]}</span>
              <span className="ws-zeit zahl" role="timer" aria-live="off">
                {alsUhr(uhr)}
              </span>
              <span className="ws-runde">
                {flow ? "Zählt hoch, bis du beendest" : zustand.modus === "fokus" ? `Runde ${runde} von ${zustand.einstellungen.runden}` : "Durchatmen"}
              </span>
            </div>
          </div>

          {zustand.ziel?.trim() && zustand.modus === "fokus" && (
            <p className="ws-ziel-anzeige">
              <span>Ziel</span> {zustand.ziel.trim()}
            </p>
          )}

          {zustand.zielFrage && (
            <section ref={zielFrageRef} className="ws-zielfrage" aria-labelledby="ws-zielfrage-titel">
              <h2 id="ws-zielfrage-titel">Hast du geschafft, was du dir vorgenommen hast?</h2>
              <p>{zustand.zielFrage.ziel}</p>
              <div className="ws-zielfrage-knoepfe">
                {ZIEL_ANTWORTEN.map((a) => (
                  <button key={a.ergebnis} type="button" className={a.klasse} onClick={() => void zielAntworten(a.ergebnis)}>
                    {a.text}
                  </button>
                ))}
              </div>
            </section>
          )}

          <div className="ws-knoepfe">
            {/* Ein Hauptknopf je Bildschirm: solange die Rückfrage offen ist, gehört er ihr */}
            <button type="button" className={`knopf ${zustand.zielFrage ? "neben" : "haupt"} ws-haupt`} onClick={startPause}>
              <Icon name={zustand.laeuft ? "pause" : "abspielen"} groesse={16} />
              {zustand.laeuft ? "Pause" : unberuehrt ? "Start" : "Weiter"}
            </button>
            <button type="button" className="knopf leise" onClick={zuruecksetzenKlick} disabled={unberuehrt}>
              <Icon name="rueckgaengig" groesse={16} />
              Zurücksetzen
            </button>
            {flow ? (
              <button type="button" className="knopf leise" onClick={flowBeendenKlick} disabled={unberuehrt}>
                <Icon name="stopp" groesse={16} />
                Beenden
              </button>
            ) : (
              <button type="button" className="knopf leise" onClick={ueberspringenKlick}>
                <Icon name="vor" groesse={16} />
                Überspringen
              </button>
            )}
          </div>
          <p className="ws-hinweis">
            {flow ? "Flow: Die Zeit zählt hoch, bis du beendest. Ab 5 Minuten zählt sie für deine Lernzeit. " : ""}
            {stellbar && !hilfeGesehen ? `Zieh den Punkt am Kreis, um die Dauer einzustellen. Eine Runde sind ${bereich.runde} Minuten${bereich.max > bereich.runde ? ", weiterziehen gibt mehr Zeit" : ""}. ` : ""}{hilfeGesehen ? "" : "Der Timer läuft weiter, wenn du in einen anderen Bereich wechselst."}
          </p>
        </section>

        {/* Die Summe steht schon groß im Kopf: hier nur die Verteilung, alles in Minuten wie oben (Testbefund 6) */}
        <section className="ws-heute" aria-labelledby="ws-heute-titel">
          <div className="abschnitt-kopf">
            <h2 id="ws-heute-titel" ref={rundenZielRef} className="abschnitt-titel">
              Heute
            </h2>
          </div>
          {runden.length > 0 && (
            <ul className="ws-runden" aria-label="Runden mit Ziel">
              {runden.map((r) => (
                <li key={r.um} data-ergebnis={r.ergebnis}>
                  <span className="ws-runden-marke" aria-hidden />
                  <span className="ws-runden-ziel">{r.ziel}</span>
                  <span className="ws-runden-meta">{rundenMeta(r, fachName(r.fachId))}</span>
                </li>
              ))}
            </ul>
          )}
          {heuteFehler ? (
            <Zustand
              art="fehler"
              titel="Deine Lernzeit lässt sich gerade nicht laden."
              region
              ebene={3}
              aktion={
                <button type="button" className="knopf leise klein" onClick={() => router.refresh()}>
                  Erneut versuchen
                </button>
              }
            >
              Der Timer läuft trotzdem. Jede Fokus-Runde wird gespeichert.
            </Zustand>
          ) : heute.length === 0 ? (
            <Zustand art="leer" icon="fokus" titel="Noch keine Lernzeit heute." region ebene={3}>
              Starte eine Fokus-Runde. Sie zählt hier für das gewählte Fach.
            </Zustand>
          ) : (
            <ul className="entry-list">
              {heute.map((e) => {
                const farbe = { "--c": fachFarbe(e.farbe) ?? "var(--text-3)" } as CSSProperties;
                return (
                  <li key={e.fachId ?? "allgemein"} className="entry-row fach-zeile">
                    <span className="fach-farbe" style={farbe} aria-hidden />
                    <div className="entry-info">
                      <span className="entry-title">{e.name}</span>
                      <span className="balkenf" style={farbe} aria-hidden>
                        <i style={{ width: `${(e.minuten / maxMinuten) * 100}%` }} />
                      </span>
                    </div>
                    <span className="fortschritt-wert zahl">{Math.round(e.minuten)} min</span>
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      </div>
    </>
  );
}

const FELDER: { schluessel: keyof typeof WS_GRENZEN; label: string; einheit: string }[] = [
  { schluessel: "fokus", label: "Fokus", einheit: "Minuten" },
  { schluessel: "kurzePause", label: "Kurze Pause", einheit: "Minuten" },
  { schluessel: "langePause", label: "Lange Pause", einheit: "Minuten" },
  { schluessel: "runden", label: "Runden bis zur langen Pause", einheit: "" },
];

/** WS-04 */
function EinstellungenFormular({
  einstellungen,
  onGespeichert,
  onAbbrechen,
}: {
  einstellungen: WsEinstellungen;
  onGespeichert: (e: WsEinstellungen) => void;
  onAbbrechen: () => void;
}) {
  const [werte, setWerte] = useState(einstellungen);
  const [laeuft, setLaeuft] = useState(false);
  const [fehler, setFehler] = useState<string | null>(null);

  async function speichern(e: React.FormEvent) {
    e.preventDefault();
    setLaeuft(true);
    setFehler(null);
    try {
      const gespeichert = await einstellungenSpeichern(werte);
      track("work_station_einstellungen", { ...gespeichert });
      onGespeichert(gespeichert);
    } catch {
      setFehler("Speichern hat nicht geklappt.");
    } finally {
      setLaeuft(false);
    }
  }

  return (
    <form className="crud-form" onSubmit={speichern} aria-labelledby="ws-einst-titel">
      <h3 id="ws-einst-titel">Einstellungen</h3>
      <div className="crud-form-reihe">
        {FELDER.map((f) => {
          const [min, max] = WS_GRENZEN[f.schluessel];
          return (
            <div key={f.schluessel}>
              <label htmlFor={`ws-${f.schluessel}`}>{f.label}</label>
              <input
                id={`ws-${f.schluessel}`}
                type="number"
                min={min}
                max={max}
                required
                aria-describedby={`ws-${f.schluessel}-grenze`}
                value={werte[f.schluessel]}
                onChange={(e) => setWerte({ ...werte, [f.schluessel]: Number(e.target.value) })}
              />
              <span id={`ws-${f.schluessel}-grenze`} className="qz-hinweis">
                {min} bis {max} {f.einheit}
              </span>
            </div>
          );
        })}
      </div>
      <label className="ws-ton">
        <input type="checkbox" checked={werte.ton} onChange={(e) => setWerte({ ...werte, ton: e.target.checked })} />
        Ton am Ende
      </label>
      {fehler && (
        <p className="formular-fehler" role="alert">
          {fehler}
        </p>
      )}
      <div className="crud-form-actions">
        <button type="submit" className="knopf haupt" aria-busy={laeuft} disabled={laeuft}>
          Speichern
        </button>
        <button type="button" className="knopf leise" onClick={onAbbrechen}>
          Abbrechen
        </button>
      </div>
    </form>
  );
}
