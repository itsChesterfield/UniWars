"use client";

import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import Link from "next/link";
import { bewertungZuruecknehmen, karteBeantworten, lernrundeAbschliessen } from "@/app/(hubs)/karteikarten/actions";
import { MarkdownAnzeige } from "@/components/hubs/markdown-editor";
import { VorlesenKnopf } from "@/components/ki/vorlesen-knopf";
import { Icon } from "@/components/nav-icon";
import { Zustand } from "@/components/zustand";
import { AbrufartMenue, useAbrufart } from "@/components/karteikarten/abrufart-wahl";
import { SternbildBild } from "@/components/karteikarten/sternbild";
import { KarteVerbessern } from "@/components/karteikarten/karte-verbessern";
import { bewegungReduziert } from "@/lib/personalisierung-store";
import { rundenEnde, wiederholText } from "@/lib/karteikarten/runden-ende";
import { fachFarbe } from "@/lib/fach-farben";
import { browserWertSchreiben, useBrowserWert } from "@/lib/browser-wert";
import { studioMelden, studioOeffnen } from "@/lib/ki/studio-kontext";
import { abrufFuer, luecke, vorschlagFrei, vorschlagLuecke, type Abruf } from "@/lib/karteikarten/abruf";
import { reifeRang, sternbild, sternVon } from "@/lib/karteikarten/sternbild";
import {
  BEWERTUNGEN,
  bewerten,
  intervallText,
  NOCHMAL_MINUTEN,
  reife,
  willNichtSitzen,
  type Bewertung,
  type KartenStand,
} from "@/lib/karteikarten/wiederholung";
import { fehlerMelden, track } from "@/lib/analytics";
import { berlinTageZwischen } from "@/lib/zeit";
import { RollText } from "@/components/bewegung/roll-text";

export type LernKarte = KartenStand & {
  id: string;
  stapel_id: string;
  vorderseite: string;
  rueckseite: string;
  naechste_abfrage: string;
  zuletzt_gelernt: string | null;
  erstellt_am: string;
  /** Notiz, aus der die Karte entstand (Quelle an der Antwort) */
  quelle_notiz_id?: string | null;
  quelle?: { titel: string } | null;
};

export type RundenStapel = { id: string; name: string; fach: { name: string; farbe: string | null } | null };

/** Gleiche Rechnung wie auf dem Server – für die Vorschau auf den Knöpfen. */
function vorschau(karte: LernKarte, bewertung: Bewertung): number {
  const tageSeit = karte.zuletzt_gelernt ? berlinTageZwischen(new Date(karte.zuletzt_gelernt), new Date()) : null;
  return bewerten(karte, bewertung, tageSeit).intervall_tage;
}

/**
 * Kurze Intervalle (schwierige/neue Karten) zuerst, sonst gemischt.
 * In einer Runde über mehrere Stapel bleiben die Karten eines Stapels beisammen (Reihenfolge der Stapel wie übergeben),
 * damit oben nicht bei jeder Karte ein anderes Sternbild steht.
 */
function reihenfolge(karten: LernKarte[], stapelFolge: string[]) {
  const rang = (k: LernKarte) => Math.max(0, stapelFolge.indexOf(k.stapel_id));
  return karten
    .map((k) => ({ k, zufall: Math.random() }))
    .sort((a, b) => rang(a.k) - rang(b.k) || Math.min(a.k.intervall_tage, 3) - Math.min(b.k.intervall_tage, 3) || a.zufall - b.zufall)
    .map(({ k }) => k);
}

/** "Nochmal"-Karten kommen nach so vielen anderen Karten in derselben Runde wieder. */
const NOCHMAL_ABSTAND = 3;

type Zaehler = Record<Bewertung, number>;
/** schwer: Karten, die in dieser Runde mit Nochmal oder War schwer bewertet wurden */
type Runde = { karten: LernKarte[]; index: number; umgedreht: boolean; zaehler: Zaehler; fertig: boolean; schwer: string[] };

const LEER: Zaehler = { 1: 0, 2: 0, 3: 0, 4: 0 };

function neueRunde(karten: LernKarte[], stapelFolge: string[]): Runde {
  return { karten: reihenfolge(karten, stapelFolge), index: 0, umgedreht: false, zaehler: { ...LEER }, fertig: false, schwer: [] };
}

const summe = (z: Zaehler) => z[1] + z[2] + z[3] + z[4];

/** Der erklärende Satz unter den Knöpfen erscheint nur bei den ersten Antworten überhaupt (Entwurf F) */
const HINWEIS_SCHLUESSEL = "universe-kk-hinweise";
const HINWEIS_ANZAHL = 3;

/**
 * „Karte sitzt“ (FEA-174, statt der Flüge in Stern und Ablage): die Karte rückt 24 px zur Seite und blendet aus, 160 ms.
 * Gewusst nach rechts, Nochmal nach links. Bei reduzierter Bewegung nur Überblendung.
 */
function karteSitzt(el: HTMLElement, richtung: 1 | -1): Promise<void> {
  const weg = bewegungReduziert() ? "none" : `translateX(${richtung * 24}px)`;
  const a = el.animate([{ transform: "none", opacity: 1 }, { transform: weg, opacity: 0 }], { duration: 160, easing: "cubic-bezier(0.2, 0, 0, 1)" });
  return a.finished.then(
    () => {
      el.style.opacity = "0";
    },
    () => undefined,
  );
}



/**
 * Vier Fächer neben der Karte: jede bewertete Karte legt sich als Linie auf ihr Fach,
 * so wächst die Auswertung während der Runde mit. Die Linien sind Schmuck, es zählt die Zahl.
 */
function Ablage({ zaehler }: { zaehler: Zaehler }) {
  return (
    <aside className="kk-ablage" aria-labelledby="kk-ablage-titel">
      <h2 className="kk-ablage-titel" id="kk-ablage-titel">
        Ablage dieser Runde
      </h2>
      <ul className="kk-faecher">
        {BEWERTUNGEN.map((b) => (
          <li key={b.wert} className={`kk-fach ${b.klasse}`} data-wert={b.wert}>
            <span className="kk-fach-linien" aria-hidden>
              {Array.from({ length: zaehler[b.wert] }, (_, i) => (
                <i key={i} />
              ))}
            </span>
            <span className="kk-fach-fuss">
              <span className="kk-fach-name">{b.name}</span>
              <span className="zahl">{zaehler[b.wert]}</span>
            </span>
          </li>
        ))}
      </ul>
    </aside>
  );
}

const ABRUF_TEXT: Record<Exclude<Abruf, "umdrehen">, string> = { luecke: "Lücke füllen", frei: "Frei abrufen" };
const STUFE_TEXT = { jung: ": frisch gelernt", sicher: ": sitzt schon" } as const;
const farbe = (f: RundenStapel["fach"]) => ({ "--c": fachFarbe(f?.farbe) ?? "var(--text-3)" }) as CSSProperties;

/** Welche Sterne nach einer Bewertung kurz aufleuchten (Stärke aus War schwer, Gewusst, War leicht) */
type Leuchten = { stapelId: string; stern: number; staerke: "schwach" | "normal" | "stark" };

export function Lernmodus({
  stapel,
  karten,
  faellige,
  kiVerfuegbar = false,
  zurueck,
}: {
  /** Ein Stapel oder, bei „Runde starten“, alle mit fälligen Karten (in dieser Reihenfolge) */
  stapel: RundenStapel[];
  /** Alle Karten dieser Stapel (für die Sternbilder) */
  karten: LernKarte[];
  /** KK-04: abgefragt werden nur fällige Karten. */
  faellige: LernKarte[];
  /** KI-14 Vorlesen ("Erklär mir das" läuft jetzt per Strg+J über UniVerse Studio) */
  kiVerfuegbar?: boolean;
  zurueck: { href: string; text: string };
}) {
  const folge = useMemo(() => stapel.map((s) => s.id), [stapel]);
  const [runde, setRunde] = useState<Runde | null>(() => (faellige.length > 0 ? neueRunde(faellige, folge) : null));
  const [speicherFehler, setSpeicherFehler] = useState(false);
  const [eingabe, setEingabe] = useState("");
  // Stand jeder Karte in dieser Runde: Sterne werden heller, sobald eine Karte gewusst ist
  const [staende, setStaende] = useState<Record<string, LernKarte>>(() => Object.fromEntries(karten.map((k) => [k.id, k])));
  const [startRang] = useState<Record<string, number>>(() => Object.fromEntries(karten.map((k) => [k.id, reifeRang(reife(k))])));
  const [leuchten, setLeuchten] = useState<Leuchten | null>(null);
  const hinweise = Number(useBrowserWert(HINWEIS_SCHLUESSEL, "0")) || 0;

  const karte = runde && !runde.fertig ? runde.karten[runde.index] : null;
  const aktStapel = stapel.find((s) => s.id === karte?.stapel_id) ?? stapel[0];
  const art = useAbrufart(aktStapel?.id ?? "");
  const abruf: Abruf = karte ? abrufFuer(art, karte) : "umdrehen";
  const lueckeText = karte && abruf === "luecke" ? luecke(karte.rueckseite) : null;
  // Wechselt die Abrufart mitten in einer Karte (Menü oben), beginnt die Karte in der neuen Art von vorn
  const [letzteArt, setLetzteArt] = useState<{ karte: string | null; abruf: Abruf }>({ karte: karte?.id ?? null, abruf });
  if (letzteArt.karte !== (karte?.id ?? null) || letzteArt.abruf !== abruf) {
    setLetzteArt({ karte: karte?.id ?? null, abruf });
    if (letzteArt.karte === (karte?.id ?? null) && runde?.umgedreht) {
      setRunde({ ...runde, umgedreht: false });
      setEingabe("");
    }
  }
  const gezeigt = Boolean(runde?.umgedreht);
  const vorschlag: Bewertung | null =
    gezeigt && karte && abruf !== "umdrehen" ? (lueckeText ? vorschlagLuecke(eingabe, lueckeText.wort) : vorschlagFrei(eingabe, karte.rueckseite)) : null;

  // Sternbild des Stapels, aus dem die Karte gerade kommt
  const jetzt = useMemo(() => new Date(), []);
  const bilder = useMemo(() => {
    const je: Record<string, LernKarte[]> = {};
    for (const k of Object.values(staende)) (je[k.stapel_id] ??= []).push(k);
    return Object.fromEntries(stapel.map((s) => [s.id, sternbild(je[s.id] ?? [], jetzt)]));
  }, [staende, stapel, jetzt]);
  const bild = aktStapel ? bilder[aktStapel.id] : null;
  const aktuellerStern = bild && karte ? sternVon(bild, karte.id) : -1;

  // UniVerse Studio kennt die gezeigte Karte (Strg+J → "Erklär mir das")
  useEffect(() => {
    studioMelden({ karte: karte ? { stapelId: karte.stapel_id, vorderseite: karte.vorderseite, rueckseite: karte.rueckseite } : null });
  }, [karte]);
  useEffect(() => () => studioMelden({ karte: null }), []);
  // Antworten pro Karte nacheinander speichern ("Nochmal" + spätere Antwort derselben Karte)
  const speicherKette = useRef(new Map<string, Promise<unknown>>());
  // Bewegung: während die Karte fliegt, wartet die Runde; Linien der Ablage für den Ring am Ende (helles Design)
  const fliegt = useRef(false);
  // Letzte Bewertung für Strg Z: Runde und Kartenstand von davor
  const letzte = useRef<{ runde: Runde; karte: LernKarte; stand: LernKarte | undefined } | null>(null);
  const lernkarte = useRef<HTMLDivElement>(null);
  const himmel = useRef<SVGSVGElement>(null);
  const nochZaehler = useRef<HTMLSpanElement>(null);
  const vorschlagKnopf = useRef<HTMLButtonElement>(null);
  // Fokus in Minuten seit Beginn der Runde (höchstens ein tickender Wert, minütlich)
  const [beginn] = useState(() => Date.now());
  const [minuten, setMinuten] = useState(0);
  useEffect(() => {
    const id = window.setInterval(() => setMinuten(Math.floor((Date.now() - beginn) / 60_000)), 15_000);
    return () => window.clearInterval(id);
  }, [beginn]);
  const [imFlug, setImFlug] = useState(false);
  const [verbessern, setVerbessern] = useState(false);

  useEffect(() => {
    if (faellige.length > 0) track("kk_lernen_gestartet", { karten: faellige.length, alle: false, stapel: folge.length });
  }, [faellige.length, folge.length]);

  // Nach dem Prüfen liegt der Fokus auf dem Vorschlag: Enter übernimmt ihn
  useEffect(() => {
    if (gezeigt && vorschlag) vorschlagKnopf.current?.focus();
  }, [gezeigt, vorschlag, runde?.index]);

  const beenden = useCallback(
    (r: Runde) => {
      const beantwortet = summe(r.zaehler);
      setRunde({ ...r, fertig: true });
      if (beantwortet > 0) {
        track("kk_lernrunde_beendet", {
          nochmal: r.zaehler[1],
          schwer: r.zaehler[2],
          gut: r.zaehler[3],
          einfach: r.zaehler[4],
          vollstaendig: r.index >= r.karten.length,
        });
        const gelernt = r.karten.slice(0, r.index);
        const ids = [...new Set(gelernt.map((k) => k.stapel_id))];
        lernrundeAbschliessen(ids, new Set(gelernt.map((k) => k.id)).size).catch((err) => fehlerMelden(err, { ort: "kk_lernrunde" }));
      }
    },
    [],
  );

  const umdrehen = useCallback(() => {
    if (fliegt.current) return;
    setRunde((r) => (r && !r.fertig ? { ...r, umgedreht: !r.umgedreht } : r));
  }, []);

  const pruefen = useCallback(() => {
    if (fliegt.current) return;
    setRunde((r) => (r && !r.fertig && !r.umgedreht ? { ...r, umgedreht: true } : r));
    track("kk_abruf_geprueft", { abruf, leer: eingabe.trim() === "" });
  }, [abruf, eingabe]);

  const antworten = useCallback(
    async (bewertung: Bewertung) => {
      if (!runde || runde.fertig || !runde.umgedreht || fliegt.current) return;
      const karte = runde.karten[runde.index];
      const kette = speicherKette.current;
      const speichern = (kette.get(karte.id) ?? Promise.resolve())
        .then(() => karteBeantworten(karte.id, bewertung))
        .catch((err) => {
          setSpeicherFehler(true);
          fehlerMelden(err, { ort: "kk_beantworten" });
        });
      kette.set(karte.id, speichern);

      // Neuer Stand wie auf dem Server: macht den Stern heller und nimmt den Fälligkeitsring weg
      const jetzt = new Date();
      const tageSeit = karte.zuletzt_gelernt ? berlinTageZwischen(new Date(karte.zuletzt_gelernt), jetzt) : null;
      const neu = bewerten(karte, bewertung, tageSeit);
      const naechste = jetzt.getTime() + (neu.intervall_tage === 0 ? NOCHMAL_MINUTEN * 60_000 : neu.intervall_tage * 86_400_000);
      const aktualisiert: LernKarte = { ...karte, ...neu, zuletzt_gelernt: jetzt.toISOString(), naechste_abfrage: new Date(naechste).toISOString() };

      let liste = runde.karten;
      if (bewertung === 1) {
        // Nicht gewusst: gleich nochmal üben – mit zurückgesetztem Stand
        const ziel = Math.min(runde.index + 1 + NOCHMAL_ABSTAND, liste.length);
        liste = [...liste.slice(0, ziel), aktualisiert, ...liste.slice(ziel)];
      }
      const naechsteRunde: Runde = {
        ...runde,
        karten: liste,
        index: runde.index + 1,
        umgedreht: false,
        zaehler: { ...runde.zaehler, [bewertung]: runde.zaehler[bewertung] + 1 },
        schwer: bewertung <= 2 && !runde.schwer.includes(karte.id) ? [...runde.schwer, karte.id] : runde.schwer,
      };
      track("kk_bewertet", { bewertung, abruf, vorschlag: vorschlag ?? undefined });
      if (hinweise < HINWEIS_ANZAHL) browserWertSchreiben(HINWEIS_SCHLUESSEL, String(hinweise + 1));

      const karteEl = lernkarte.current;
      if (karteEl) {
        fliegt.current = true;
        setImFlug(true);
        await karteSitzt(karteEl, bewertung === 1 ? -1 : 1);
        fliegt.current = false;
        setImFlug(false);
      }
      // Dunkles Design: der Stern der Karte leuchtet kurz auf (das Segment füllt sich über den neuen Stand)
      const stern = bild ? sternVon(bild, karte.id) : -1;
      if (bewertung > 1 && stern >= 0) {
        const l: Leuchten = { stapelId: karte.stapel_id, stern, staerke: bewertung === 2 ? "schwach" : bewertung === 4 ? "stark" : "normal" };
        setLeuchten(l);
        window.setTimeout(() => setLeuchten((x) => (x === l ? null : x)), 900);
      }
      letzte.current = { runde, karte, stand: staende[karte.id] };
      setStaende((s) => ({ ...s, [karte.id]: aktualisiert }));
      setEingabe("");
      if (naechsteRunde.index >= naechsteRunde.karten.length) beenden(naechsteRunde);
      else setRunde(naechsteRunde);
    },
    [runde, beenden, bild, abruf, vorschlag, hinweise, staende],
  );

  /** Strg Z: letzte Bewertung zurück; die Karte liegt wieder aufgedeckt da und kann neu bewertet werden */
  const zuruecknehmen = useCallback(() => {
    const l = letzte.current;
    if (!l || fliegt.current || !runde || runde.fertig) return;
    letzte.current = null;
    setRunde({ ...l.runde, umgedreht: true });
    setStaende((s) => {
      const neu = { ...s };
      if (l.stand) neu[l.karte.id] = l.stand;
      else delete neu[l.karte.id];
      return neu;
    });
    const kette = speicherKette.current;
    const vorher = { intervall_tage: l.karte.intervall_tage, leichtigkeit: l.karte.leichtigkeit, wiederholungen: l.karte.wiederholungen, fehler: l.karte.fehler, naechste_abfrage: l.karte.naechste_abfrage, zuletzt_gelernt: l.karte.zuletzt_gelernt };
    kette.set(
      l.karte.id,
      (kette.get(l.karte.id) ?? Promise.resolve())
        .then(() => bewertungZuruecknehmen(l.karte.id, vorher))
        .catch((err) => {
          setSpeicherFehler(true);
          fehlerMelden(err, { ort: "kk_zuruecknehmen" });
        }),
    );
    track("kk_bewertung_zurueck");
  }, [runde]);

  // Leertaste = umdrehen, 1–4 = Nochmal / War schwer / Gewusst / War leicht; im Eingabefeld gilt Enter (Lücke) bzw. Strg+Enter (frei)
  useEffect(() => {
    const taste = (e: KeyboardEvent) => {
      if (document.querySelector("dialog[open]")) return;
      if ((e.ctrlKey || e.metaKey) && !e.shiftKey && e.key.toLowerCase() === "z" && letzte.current) {
        const ziel = e.target instanceof HTMLElement ? e.target.closest("input, textarea, [contenteditable=true]") : null;
        if (ziel) return; // im Eingabefeld gehört Strg Z dem Text
        e.preventDefault();
        zuruecknehmen();
        return;
      }
      const feld = e.target instanceof HTMLElement ? e.target.closest<HTMLInputElement | HTMLTextAreaElement>("input, textarea, [contenteditable=true]") : null;
      if (feld && !("readOnly" in feld && feld.readOnly)) return;
      if (e.key === " " && abruf === "umdrehen") {
        if (e.target instanceof HTMLButtonElement) return; // der Knopf selbst löst schon aus
        e.preventDefault();
        umdrehen();
      } else if (["1", "2", "3", "4"].includes(e.key)) void antworten(Number(e.key) as Bewertung);
    };
    window.addEventListener("keydown", taste);
    return () => window.removeEventListener("keydown", taste);
  }, [umdrehen, antworten, abruf, zuruecknehmen]);

  function alleLernen() {
    setEingabe("");
    setRunde(neueRunde(karten.map((k) => staende[k.id] ?? k), folge));
    track("kk_lernen_gestartet", { karten: karten.length, alle: true });
  }

  function schwereNochmal(ids: string[]) {
    setEingabe("");
    setRunde(neueRunde(ids.map((id) => staende[id]).filter(Boolean), folge));
    track("kk_lernen_gestartet", { karten: ids.length, alle: false, schwere: true });
  }

  const zurueckLink = (
    <Link href={zurueck.href} className="knopf leise klein zurueck-link" aria-label={`Zurück: ${zurueck.text}`}>
      <Icon name="pfeil-links" groesse={16} />
      <span className="kk-zurueck-text">{zurueck.text}</span>
    </Link>
  );

  if (!runde) {
    return (
      <>
        {zurueckLink}
        <Zustand
          art="leer"
          icon="haken"
          titel="Heute ist nichts fällig."
          ebene={1}
          aktion={
            karten.length > 0 && (
              <button type="button" className="knopf neben klein" onClick={alleLernen}>
                Trotzdem alle lernen
              </button>
            )
          }
        >
          {stapel.length === 1 ? `Alle Karten in „${stapel[0].name}“ sind wiederholt. Morgen geht es weiter.` : "Alle Karten sind wiederholt. Morgen geht es weiter."}
        </Zustand>
      </>
    );
  }

  if (runde.fertig) {
    const beantwortet = summe(runde.zaehler);
    const gelernt = runde.karten.slice(0, runde.index);
    const ids = new Set(gelernt.map((k) => k.id));
    const anzahl = ids.size;
    const beruehrt = stapel.filter((s) => gelernt.some((k) => k.stapel_id === s.id));
    const imStapel = karten.filter((k) => beruehrt.some((s) => s.id === k.stapel_id));
    const ende = rundenEnde(imStapel, imStapel.map((k) => staende[k.id] ?? k), ids, new Date());
    const sicher = gelernt.filter((k, i, l) => l.findIndex((x) => x.id === k.id) === i && !runde.schwer.includes(k.id)).length;
    const fach = beruehrt.length > 0 && beruehrt.every((s) => s.fach?.name === beruehrt[0].fach?.name) ? beruehrt[0].fach : null;
    const name = fach?.name ?? (beruehrt.length === 1 ? beruehrt[0].name : "dieser Stapel");
    const zugewinn = ende.nachher - ende.vorher;
    // Sterne, die in dieser Runde heller geworden sind, leuchten am Ende einmal auf (dunkles Design)
    const heller = Object.values(staende).filter((k) => reifeRang(reife(k)) > (startRang[k.id] ?? 0));
    const hellerJe = (id: string) => {
      const b = bilder[id];
      return [...new Set(heller.filter((k) => k.stapel_id === id).map((k) => sternVon(b, k.id)))].filter((i) => i >= 0);
    };
    return (
      <>
        {zurueckLink}
        <section className="kk-ende rg-ende" style={{ "--c": fachFarbe(fach?.farbe) ?? "var(--text-2)" } as CSSProperties}>
          <h1>{beantwortet > 0 ? "Runde geschafft." : "Runde beendet."}</h1>
          {beantwortet > 0 && (
            <>
              {/* Peak-End: drei Zahlen nacheinander, dann wächst der Lernstand (Zugewinn erst Gold, dann Fachfarbe) */}
              <dl className="rg-zahlen">
                <div style={{ "--i": 0 } as CSSProperties}>
                  <dt>Karten</dt>
                  <dd className="zahl">{anzahl}</dd>
                </div>
                <div style={{ "--i": 1 } as CSSProperties}>
                  <dt>Sicher gewusst</dt>
                  <dd>
                    <span className="zahl">{sicher}</span> von <span className="zahl">{anzahl}</span>
                  </dd>
                </div>
                {ende.naechste && (
                  <div style={{ "--i": 2 } as CSSProperties}>
                    <dt>Nächste Wiederholung</dt>
                    <dd>{wiederholText(ende.naechste, new Date())}</dd>
                  </div>
                )}
              </dl>
              <div className="rg-stand">
                <p>
                  Lernstand {name}: {zugewinn > 0 ? <><span className="zahl">{ende.vorher} %</span> auf <span className="zahl">{ende.nachher} %</span></> : <span className="zahl">{ende.nachher} %</span>} sitzen.
                </p>
                <span className="rg-balken" role="img" aria-label={`${ende.nachher} Prozent sitzen`}>
                  <i className="rg-vorher" style={{ width: `${ende.vorher}%` }} />
                  {zugewinn > 0 && <i className="rg-dazu" style={{ left: `${ende.vorher}%`, width: `${zugewinn}%` }} />}
                </span>
                <p className="rg-satz">
                  {ende.morgen > 0 ? `Bis morgen ${ende.morgen === 1 ? "ist eine Karte" : `sind ${ende.morgen} Karten`} fällig.` : "Bis morgen ist nichts mehr fällig."}
                </p>
              </div>
            </>
          )}
          {beruehrt.length > 0 && heller.length > 0 && (
            <div className="kk-nur-dunkel">
              <div className="kk-ende-himmel">
                {beruehrt.map((s) => (
                  <figure key={s.id} className="kk-ende-bild">
                    <SternbildBild bild={bilder[s.id]} breite={560} hoehe={beruehrt.length > 1 ? 150 : 180} massstab={1.7} hervor={hellerJe(s.id)} label={`Sternbild ${s.name}`} />
                    {beruehrt.length > 1 && <figcaption>{s.name}</figcaption>}
                  </figure>
                ))}
              </div>
            </div>
          )}
          {speicherFehler && (
            <p className="formular-fehler" role="alert">
              Einige Antworten konnten nicht gespeichert werden.
            </p>
          )}
          <div className="kk-ende-knoepfe">
            <Link href={zurueck.href} className="knopf haupt">
              {zurueck.href === "/karteikarten" ? "Zur Übersicht" : "Zurück zum Stapel"}
            </Link>
            {runde.schwer.length > 0 ? (
              <button type="button" className="knopf leise" onClick={() => schwereNochmal(runde.schwer)}>
                Schwere noch einmal
              </button>
            ) : (
              <button type="button" className="knopf leise" onClick={alleLernen}>
                Nochmal alle lernen
              </button>
            )}
          </div>
        </section>
      </>
    );
  }

  const k = runde.karten[runde.index];
  const rest = runde.karten.length - runde.index;
  const stufe = art === "auto" && abruf !== "umdrehen" ? STUFE_TEXT[reife(k) === "sicher" ? "sicher" : "jung"] : "";
  const zeigeHinweis = hinweise < HINWEIS_ANZAHL;

  const bewertKnopf = (b: Bewertung) => {
    const info = BEWERTUNGEN.find((x) => x.wert === b)!;
    const klasse = b === 3 ? "knopf haupt kk-bewert gross" : b === 1 ? "knopf neben kk-bewert gross" : "knopf leise klein kk-bewert";
    return (
      <button
        key={b}
        ref={vorschlag === b ? vorschlagKnopf : undefined}
        type="button"
        className={`${klasse}${vorschlag === b ? " vorschlag" : ""}`}
        onClick={() => void antworten(b)}
      >
        <span className="kk-bewert-name">{info.name}</span>
        <span className="kk-bewert-zeit">{b === 1 ? "gleich wieder" : `in ${intervallText(vorschau(k, b), true)}`}</span>
        <kbd>{b}</kbd>
      </button>
    );
  };

  return (
    <div className="kk-lernen">
      <div className="kk-lernen-kopf">
        {zurueckLink}
        <AbrufartMenue stapelId={k.stapel_id} />
        <button type="button" className="knopf leise klein" onClick={() => beenden(runde)}>
          Beenden
        </button>
      </div>
      <div className="kk-runde-titel">
        <span className="kk-runde-fach">
          <i className="menue-farbe" style={farbe(aktStapel?.fach ?? null)} aria-hidden />
          {aktStapel?.fach?.name ?? "Ohne Fach"}
        </span>
        <span className="kk-runde-stapel">{aktStapel?.name}</span>
        <RollText className="zahl kk-nur-hell kk-runde-zahl" wert={`${runde.index + 1} / ${runde.karten.length}`} />
        {minuten > 0 && <span className="rg-fokus">Fokus seit {minuten} Min.</span>}
      </div>
      <span
        className="balkenf kk-fortschritt kk-nur-hell"
        role="progressbar"
        aria-label="Fortschritt der Runde"
        aria-valuemin={0}
        aria-valuemax={runde.karten.length}
        aria-valuenow={runde.index}
      >
        <i style={{ width: `${(runde.index / runde.karten.length) * 100}%` }} />
      </span>

      {/* Dunkles Design: das Sternbild des Stapels über der Karte, der aktuelle Stern pulsiert (Entwurf F) */}
      {bild && (
        <div className="kk-nur-dunkel kk-runde-himmel">
          <SternbildBild
            key={aktStapel?.id}
            svgRef={himmel}
            bild={bild}
            breite={720}
            hoehe={170}
            massstab={1.7}
            aktuell={aktuellerStern}
            aufleuchten={leuchten && leuchten.stapelId === aktStapel?.id ? leuchten : null}
            label={`Sternbild ${aktStapel?.name}: ${bild.sterne.filter((s) => s.reife === "sicher").length} von ${bild.sterne.length} Sternen leuchten`}
          />
          <span className="kk-runde-rest" ref={nochZaehler} role="status">
            Noch <span className="zahl">{rest}</span> {rest === 1 ? "Karte" : "Karten"}
          </span>
        </div>
      )}

      <div className="kk-buehne">
        <div className="kk-spielfeld" data-fliegt={imFlug || undefined}>
          {abruf === "umdrehen" ? (
            /* Klick auf die Karte dreht sie um; per Tastatur über den Knopf darunter oder die Leertaste */
            <div key={`${k.id}-${runde.index}`} ref={lernkarte} className={`kk-lernkarte ${gezeigt ? "umgedreht" : ""}`} onClick={umdrehen}>
              <div className="kk-lernkarte-innen">
                <div className="kk-seite kk-vorne" aria-hidden={gezeigt}>
                  <span className="kk-seite-label">Vorderseite</span>
                  <MarkdownAnzeige key={`v-${k.id}`} wert={k.vorderseite} label="Vorderseite" />
                </div>
                <div className="kk-seite kk-hinten" aria-hidden={!gezeigt}>
                  <span className="kk-seite-label">Rückseite</span>
                  <MarkdownAnzeige key={`r-${k.id}`} wert={k.rueckseite} label="Rückseite" />
                </div>
              </div>
            </div>
          ) : (
            <div key={`${k.id}-${runde.index}`} ref={lernkarte} className="kk-lernkarte kk-abruf">
              <div className="kk-seite kk-abruf-seite">
                <span className="kk-abruf-art">
                  {ABRUF_TEXT[abruf]}
                  {stufe}
                </span>
                {lueckeText ? (
                  <>
                    <div className="kk-abruf-frage">
                      <MarkdownAnzeige key={`v-${k.id}`} wert={k.vorderseite} label="Frage" />
                    </div>
                    <p className="kk-luecke">
                      {lueckeText.vor}
                      <input
                        className="kk-luecke-feld"
                        aria-label="Fehlender Begriff"
                        autoFocus
                        autoComplete="off"
                        spellCheck={false}
                        value={eingabe}
                        readOnly={gezeigt}
                        style={{ width: `${Math.max(8, lueckeText.wort.length + 2)}ch` }}
                        onChange={(e) => setEingabe(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === "Enter" && !gezeigt) {
                            e.preventDefault();
                            pruefen();
                          }
                        }}
                      />
                      {lueckeText.nach}
                    </p>
                    {gezeigt && vorschlag !== 3 && (
                      <p className="kk-abruf-loesung">
                        Gesucht war: <mark>{lueckeText.wort}</mark>
                      </p>
                    )}
                  </>
                ) : (
                  <>
                    <div className="kk-abruf-frage gross">
                      <MarkdownAnzeige key={`v-${k.id}`} wert={k.vorderseite} label="Frage" />
                    </div>
                    <textarea
                      className="kk-frei-feld"
                      aria-label="Deine Antwort"
                      autoFocus
                      rows={3}
                      placeholder="Erst selbst erinnern, dann vergleichen"
                      value={eingabe}
                      readOnly={gezeigt}
                      onChange={(e) => setEingabe(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter" && (e.metaKey || e.ctrlKey) && !gezeigt) {
                          e.preventDefault();
                          pruefen();
                        }
                      }}
                    />
                    {gezeigt && (
                      <div className="kk-abruf-loesung">
                        <span className="kk-abruf-unter">Auf der Karte</span>
                        <MarkdownAnzeige key={`r-${k.id}`} wert={k.rueckseite} label="Antwort" />
                      </div>
                    )}
                  </>
                )}
              </div>
            </div>
          )}

          {kiVerfuegbar && (
            <div className="kk-vorlesen">
              {/* KI-14: Seite vorlesen (außerhalb der Karte, damit der Klick sie nicht umdreht) */}
              <VorlesenKnopf
                key={`${k.id}-${gezeigt ? "r" : "v"}`}
                text={gezeigt ? k.rueckseite : k.vorderseite}
                cacheKey={`kk-${k.id}-${gezeigt ? "r" : "v"}`}
                label={gezeigt ? "Rückseite vorlesen" : "Vorderseite vorlesen"}
              />
            </div>
          )}

          {gezeigt && k.quelle && k.quelle_notiz_id && (
            <p className="rg-quelle">
              Quelle: <Link href={`/notizen?id=${k.quelle_notiz_id}`}>Notiz {k.quelle.titel}</Link>
            </p>
          )}

          {/* Tastenkürzel nur mit Tastatur; am Handy ein Knopf (Testbefund 1.12.: „Strg + J“ gibt es dort nicht) */}
          {gezeigt && (
            <p className="kk-tipp kk-tipp-tastatur">
              Nicht verstanden? <kbd>Strg</kbd> + <kbd>J</kbd>, dann erklärt dir UniVerse Studio diese Karte.
            </p>
          )}
          {gezeigt && kiVerfuegbar && (
            <button
              type="button"
              className="knopf leise klein kk-erklaeren"
              onClick={() => studioOeffnen(`Erklär mir diese Karteikarte. Vorderseite: ${k.vorderseite} Rückseite: ${k.rueckseite}`)}
            >
              <Icon name="studio" groesse={16} />
              Erklären lassen
            </button>
          )}

          {/* Karte, die nicht sitzen will: Teilen oder Umformulieren statt noch einer Wiederholung (Aufgabe 15) */}
          {gezeigt && willNichtSitzen(k) && (
            <div className="kk-hartnaeckig" role="note">
              <p>
                Diese Karte will nicht sitzen, <span className="zahl">{k.fehler}</span>-mal vergessen. Teilen oder umformulieren?
              </p>
              <button type="button" className="knopf leise klein" onClick={() => setVerbessern(true)}>
                <Icon name="stift" groesse={16} />
                Karte verbessern
              </button>
            </div>
          )}
          {verbessern && (
            <KarteVerbessern
              karte={k}
              onSchliessen={() => setVerbessern(false)}
              onGeaendert={(vorderseite, rueckseite) => {
                // Neuer Text gilt sofort, auch für spätere „Nochmal“-Durchgänge dieser Karte
                setRunde((r) => (r ? { ...r, karten: r.karten.map((x) => (x.id === k.id ? { ...x, vorderseite, rueckseite } : x)) } : r));
                setStaende((st) => ({ ...st, [k.id]: { ...st[k.id], vorderseite, rueckseite } }));
              }}
            />
          )}

          {gezeigt ? (
            <div className="kk-bewerten" role="group" aria-label="Wie gut wusstest du es?">
              <div className="kk-bewerten-haupt">{([1, 3] as const).map(bewertKnopf)}</div>
              <div className="kk-bewerten-neben">{([2, 4] as const).map(bewertKnopf)}</div>
              {vorschlag && (
                <p className="kk-vorschlag-text">
                  Vorschlag aus deiner Antwort: {BEWERTUNGEN.find((x) => x.wert === vorschlag)?.name}. Du entscheidest.
                  <span className="kk-tipp-tastatur">
                    {" "}
                    <kbd>Enter</kbd> übernimmt.
                  </span>
                </p>
              )}
              {zeigeHinweis && (
                <p className="kk-tipp">
                  <span className="kk-nur-dunkel-inline">Gewusst lässt den Stern oben leuchten.</span>
                  <span className="kk-nur-hell-inline">Gewusst legt die Karte ab.</span> Nochmal holt sie in dieser Runde zurück. Vertippt? <kbd>Strg</kbd> + <kbd>Z</kbd>
                </p>
              )}
            </div>
          ) : abruf === "umdrehen" ? (
            <button type="button" className="knopf haupt kk-aufdecken" onClick={umdrehen} autoFocus>
              Umdrehen
              <kbd>Leertaste</kbd>
            </button>
          ) : (
            <button type="button" className="knopf haupt kk-aufdecken" onClick={pruefen}>
              Prüfen
              <kbd>{abruf === "frei" ? "Strg + Enter" : "Enter"}</kbd>
            </button>
          )}
        </div>

        <div className="kk-nur-hell">
          <Ablage zaehler={runde.zaehler} />
        </div>
      </div>
    </div>
  );
}
