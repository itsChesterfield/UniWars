"use client";

import { ZoomMenue } from "./zoom-menue";
import { memo, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { pdfjsLaden } from "@/lib/pdf-reader/pdfjs-browser";
import { pdfMarkdownLink } from "@/lib/pdf-reader/fundstelle";
import { Icon } from "@/components/nav-icon";
import { Zustand } from "@/components/zustand";
import type { PDFDocumentLoadingTask, PDFDocumentProxy, RenderTask } from "pdfjs-dist";
import {
  markierungAendern,
  markierungAnlegen,
  kartenAusMarkierungen,
  markierungAlsKarte,
  markierungLoeschen,
  pdfStandSpeichern,
  type Markierung,
} from "@/app/(hubs)/pdf-reader/actions";
import { fehlerMelden, track } from "@/lib/analytics";
import {
  istFarbe,
  markierungenAlsText,
  punktTrifft,
  rechteckeAusAuswahl,
  type Farbe,
  type Rechteck,
} from "@/lib/pdf-reader/markierungen";
import { quelleSeitenSpeichern } from "@/app/(hubs)/lernraum/actions";
import { karteLoeschen } from "@/app/(hubs)/karteikarten/actions";
import { studioMelden, studioOeffnen } from "@/lib/ki/studio-kontext";
import { browserWertSchreiben, useBrowserWert } from "@/lib/browser-wert";
import { inZweiterAnsichtOeffnen } from "@/lib/geteilte-ansicht";
import { notizZuPdfAnlegen } from "@/app/(hubs)/notizen/actions";
import { AuswahlMenue, MarkierungMenue, MarkierungsListe, type MenuePosition } from "@/components/pdf-reader/markier-menue";
import { meldung } from "@/components/meldung";
import { GoldLinie } from "@/components/bewegung/gold-fuellung";
import { ablegen } from "@/lib/bewegung/ablegen";

/** auto: Folien (Querformat) ganz sichtbar, Hochformat auf Seitenbreite */
type Zoom = "auto" | "breite" | "seite" | number;
type Masse = { breite: number; hoehe: number };
type Treffer = { seite: number; nr: number };
type Erfasst = { seite: number; rechtecke: Rechteck[]; text: string };

const STIFT_SPEICHER = "uniwars-pdf-stift";
const ANSICHT_SPEICHER = "uniwars-pdf-ansicht";
type Ansicht = "fliessend" | "seitenweise";
/** Mindestabstand beim Blättern mit dem Mausrad im Modus „Seite für Seite“ */
const BLAETTER_PAUSE_MS = 450;
const KEINE_MARKIERUNGEN: Markierung[] = [];

function gespeicherteFarbe(): Farbe {
  try {
    const wert = window.localStorage.getItem(STIFT_SPEICHER);
    return istFarbe(wert) ? wert : "GELB";
  } catch {
    return "GELB";
  }
}

/** Position für ein Menü über (oder, wenn oben kein Platz ist, unter) einem Bereich. */
function menuePosition(r: { left: number; top: number; width: number; bottom: number }): MenuePosition {
  const unten = r.top < 120;
  return { x: r.left + r.width / 2, y: unten ? r.bottom + 10 : r.top - 10, unten };
}

const ZOOM_STUFEN = [0.5, 0.75, 1, 1.25, 1.5, 2];
const MIN_ZOOM = 0.5;
const MAX_ZOOM = 2;
const SEITEN_ABSTAND = 10;
const RAND = 12;

function vorkommen(text: string, suche: string): number[] {
  const t = text.toLocaleLowerCase("de-DE");
  const positionen: number[] = [];
  if (!suche) return positionen;
  for (let i = t.indexOf(suche); i !== -1; i = t.indexOf(suche, i + suche.length)) positionen.push(i);
  return positionen;
}

export type PdfNotiz = { id: string; titel: string; vorschau: string; seiten?: number[] };

export function PdfReader({
  datei,
  url,
  startSeite,
  startLesezeichen,
  startMarkierungen,
  eingelesen = 0,
  startNotizen = [],
  kopf,
  fachFarbe = null,
}: {
  datei: { id: string; name: string };
  /** Aufgabe 17, Schritt 7b: Markierungen als Unterstrich in dieser Farbe (`fachFarbe()`), ohne Fach Text 2 */
  fachFarbe?: string | null;
  url: string;
  startSeite: number;
  startLesezeichen: number[];
  startMarkierungen: Markierung[];
  /** KI-03: Mistral-Key gesetzt → "✨ KI"-Knopf anzeigen */
  kiVerfuegbar?: boolean;
  /** Seiten, deren Text schon gespeichert ist (0 = UniVerse Studio kennt die PDF noch nicht) */
  eingelesen?: number;
  /** Mit dieser PDF verknüpfte Notizen – stehen gleich offen in der Seitenleiste */
  startNotizen?: PdfNotiz[];
  /** Links in der Leiste: Reiter der offenen PDFs oder der Dateiname (FEA-154) */
  kopf?: React.ReactNode;
}) {
  const [doc, setDoc] = useState<PDFDocumentProxy | null>(null);
  const [masse, setMasse] = useState<Masse[]>([]);
  const [ladeFehler, setLadeFehler] = useState<string | null>(null);
  const [zoom, setZoom] = useState<Zoom>("auto");
  const [flaeche, setFlaeche] = useState<Masse>({ breite: 0, hoehe: 0 });
  const [seite, setSeite] = useState(startSeite);
  const [seiteEingabe, setSeiteEingabe] = useState(String(startSeite));
  const [lesezeichen, setLesezeichen] = useState<number[]>(startLesezeichen);
  const [notizen, setNotizen] = useState<PdfNotiz[]>(startNotizen);
  const [notizLaeuft, setNotizLaeuft] = useState(false);
  // Gibt es Notizen zur PDF, ist die Seitenleiste direkt mit ihnen offen
  const [seitenleiste, setSeitenleiste] = useState(startNotizen.length > 0);
  const [leistenTab, setLeistenTab] = useState<"notizen" | "markierungen" | "lesezeichen">(startNotizen.length > 0 ? "notizen" : "markierungen");
  const [markierungen, setMarkierungen] = useState<Markierung[]>(startMarkierungen);
  /** FEA-189: Markierungen mit Text, die Sammelaktion erscheint ab zwei */
  const sammelbar = markierungen.filter((m) => m.text.trim()).length;
  const [stift, setStift] = useState<Farbe | null>(null);
  const [auswahlMenue, setAuswahlMenue] = useState<MenuePosition | null>(null);
  const [aktiv, setAktiv] = useState<{ id: string; pos: MenuePosition } | null>(null);
  const [suchOffen, setSuchOffen] = useState(false);
  const [suchText, setSuchText] = useState("");
  const [gefundeneTreffer, setTreffer] = useState<{ suche: string; liste: Treffer[] }>({ suche: "", liste: [] });
  const [trefferIndex, setTrefferIndex] = useState(0);
  const [sucht, setSucht] = useState(false);
  const [vollbild, setVollbild] = useState(false);
  const [satz, setSatz] = useState<{ text: string; karteIds: string[] } | null>(null);
  const [kartenLaufen, setKartenLaufen] = useState(false);
  const zurueck = useRef<HTMLButtonElement>(null);
  // Fließend scrollen oder Seite für Seite blättern (pro Gerät gemerkt)
  const ansicht: Ansicht = useBrowserWert(ANSICHT_SPEICHER, "fliessend") === "seitenweise" ? "seitenweise" : "fliessend";
  const seitenweise = ansicht === "seitenweise";
  const ansichtRef = useRef(ansicht);
  const readerRef = useRef<HTMLDivElement>(null);
  const letztesBlaettern = useRef(0);

  const scrollRef = useRef<HTMLDivElement>(null);
  const seitenRefs = useRef<(HTMLDivElement | null)[]>([]);
  const textCache = useRef<Map<number, string[]>>(new Map());
  const suchFeld = useRef<HTMLInputElement>(null);
  const wiederhergestellt = useRef(false);
  const seiteRef = useRef(startSeite);
  // Lesestelle: Seite und Anteil darin (0 = oberer Rand der Seite). Bleibt beim Ändern von Fenstergröße und Zoom (FEA-184)
  const lesestelle = useRef({ seite: startSeite, anteil: 0 });
  const zeigerUnten = useRef(false);
  const stiftRef = useRef(stift);
  useEffect(() => {
    stiftRef.current = stift;
  }, [stift]);

  // --- Laden -----------------------------------------------------------------
  useEffect(() => {
    let abgebrochen = false;
    let laden: PDFDocumentLoadingTask | undefined;
    (async () => {
      try {
        const pdfjs = await pdfjsLaden();
        if (abgebrochen) return;
        laden = pdfjs.getDocument({ url });
        const geladen = await laden.promise;
        if (abgebrochen) return;
        const liste: Masse[] = [];
        for (let i = 1; i <= geladen.numPages; i++) {
          const p = await geladen.getPage(i);
          const v = p.getViewport({ scale: 1 });
          liste.push({ breite: v.width, hoehe: v.height });
        }
        if (abgebrochen) return;
        setDoc(geladen);
        setMasse(liste);
        track("pdf_geoeffnet", { seiten: geladen.numPages });
      } catch (err) {
        if (!abgebrochen) {
          setLadeFehler("Die PDF konnte nicht geladen werden.");
          fehlerMelden(err, { ort: "pdf_laden" });
        }
      }
    })();
    return () => {
      abgebrochen = true;
      void laden?.destroy().catch(() => undefined);
    };
  }, [url]);

  // Größe der Lesefläche für "Seitenbreite" / "Ganze Seite"
  useEffect(() => {
    const el = scrollRef.current;
    if (!el) return;
    const beobachter = new ResizeObserver(() => setFlaeche({ breite: el.clientWidth, hoehe: el.clientHeight }));
    beobachter.observe(el);
    return () => beobachter.disconnect();
  }, []);

  const massstab = useCallback(
    (m: Masse) => {
      if (typeof zoom === "number") return zoom;
      const breite = Math.max(100, flaeche.breite - RAND) / m.breite;
      const ganz = Math.min(breite, Math.max(100, flaeche.hoehe - SEITEN_ABSTAND * 2) / m.hoehe);
      if (zoom === "breite") return breite;
      if (zoom === "auto") return m.breite > m.hoehe ? ganz : breite;
      return ganz;
    },
    [zoom, flaeche],
  );

  const anzahl = masse.length;

  // --- Navigation ------------------------------------------------------------
  const zuSeite = useCallback(
    (nr: number, verhalten: ScrollBehavior = "auto") => {
      const ziel = Math.min(Math.max(1, nr), Math.max(1, anzahl));
      const el = seitenRefs.current[ziel - 1];
      const container = scrollRef.current;
      // Seite für Seite: es ist immer nur eine Seite da – nach oben an ihren Anfang
      if (ansichtRef.current === "seitenweise") container?.scrollTo({ top: 0 });
      else if (el && container) container.scrollTo({ top: el.offsetTop - SEITEN_ABSTAND / 2, behavior: verhalten });
      seiteRef.current = ziel;
      lesestelle.current = { seite: ziel, anteil: 0 };
      setSeite(ziel);
      setSeiteEingabe(String(ziel));
    },
    [anzahl],
  );

  // PDF-05: dort weiterlesen, wo man aufgehört hat
  useEffect(() => {
    if (wiederhergestellt.current || anzahl === 0 || flaeche.breite === 0) return;
    wiederhergestellt.current = true;
    requestAnimationFrame(() => zuSeite(startSeite));
  }, [anzahl, flaeche.breite, startSeite, zuSeite]);

  // Neuer Maßstab (Zoom, Fenstergröße, Seitenleiste): an derselben Stelle weiterlesen statt an derselben Pixelzahl
  useLayoutEffect(() => {
    const container = scrollRef.current;
    if (!wiederhergestellt.current || !container || anzahl === 0 || seitenweise) return;
    const { seite: nr, anteil } = lesestelle.current;
    const el = seitenRefs.current[nr - 1];
    if (!el) return;
    container.scrollTop = el.offsetTop - SEITEN_ABSTAND / 2 + anteil * (el.offsetHeight + SEITEN_ABSTAND);
  }, [massstab, anzahl, seitenweise]);

  // Beim Wechsel der Ansicht auf der aktuellen Seite bleiben
  useEffect(() => {
    if (ansichtRef.current === ansicht) return;
    ansichtRef.current = ansicht;
    const nr = seiteRef.current;
    requestAnimationFrame(() => zuSeite(nr));
  }, [ansicht, zuSeite]);

  function ansichtUmschalten() {
    const neu: Ansicht = seitenweise ? "fliessend" : "seitenweise";
    // Seite für Seite liest sich am besten, wenn die ganze Seite passt
    if (neu === "seitenweise" && (zoom === "breite" || zoom === "auto")) setZoom("seite");
    browserWertSchreiben(ANSICHT_SPEICHER, neu === "seitenweise" ? neu : null);
    track("pdf_ansicht", { ansicht: neu });
  }

  /** Seite für Seite: am Seitenende weiterscrollen blättert um. */
  function beimRad(e: React.WheelEvent) {
    if (!seitenweise || e.ctrlKey || Math.abs(e.deltaY) < Math.abs(e.deltaX)) return;
    const c = scrollRef.current;
    if (!c) return;
    const jetzt = Date.now();
    if (jetzt - letztesBlaettern.current < BLAETTER_PAUSE_MS) return;
    const unten = c.scrollTop + c.clientHeight >= c.scrollHeight - 2;
    const oben = c.scrollTop <= 0;
    if (e.deltaY > 0 && unten && seiteRef.current < anzahl) {
      letztesBlaettern.current = jetzt;
      zuSeite(seiteRef.current + 1);
    } else if (e.deltaY < 0 && oben && seiteRef.current > 1) {
      letztesBlaettern.current = jetzt;
      zuSeite(seiteRef.current - 1);
    }
  }

  // --- Vollbild ----------------------------------------------------------------
  function vollbildUmschalten() {
    if (vollbild) {
      if (document.fullscreenElement) void document.exitFullscreen().catch(() => undefined);
      setVollbild(false);
      return;
    }
    setVollbild(true);
    track("pdf_vollbild");
    // Ohne Fullscreen-API (z. B. iPhone) füllt der Reader trotzdem das ganze Fenster
    readerRef.current?.requestFullscreen?.().catch(() => undefined);
  }

  useEffect(() => {
    const geaendert = () => {
      if (!document.fullscreenElement) setVollbild(false);
    };
    document.addEventListener("fullscreenchange", geaendert);
    return () => document.removeEventListener("fullscreenchange", geaendert);
  }, []);

  function beimScrollen() {
    if (auswahlMenue) setAuswahlMenue(null);
    if (aktiv) setAktiv(null);
    const container = scrollRef.current;
    if (!container || anzahl === 0 || ansichtRef.current === "seitenweise") return;
    // Lesestelle am oberen Rand merken
    for (let i = anzahl - 1; i >= 0; i--) {
      const el = seitenRefs.current[i];
      if (!el) continue;
      const oben = el.offsetTop - SEITEN_ABSTAND / 2;
      if (oben > container.scrollTop && i > 0) continue;
      const anteil = (container.scrollTop - oben) / (el.offsetHeight + SEITEN_ABSTAND);
      lesestelle.current = { seite: i + 1, anteil: Math.min(1, Math.max(0, anteil)) };
      break;
    }
    const marke = container.scrollTop + container.clientHeight / 3;
    let aktuell = 1;
    for (let i = 0; i < anzahl; i++) {
      const el = seitenRefs.current[i];
      if (el && el.offsetTop <= marke) aktuell = i + 1;
      else break;
    }
    if (aktuell !== seiteRef.current) {
      seiteRef.current = aktuell;
      setSeite(aktuell);
      setSeiteEingabe(String(aktuell));
    }
  }

  // Zuletzt gelesene Seite speichern: kurz nach dem Blättern und beim Schließen
  useEffect(() => {
    if (anzahl === 0) return;
    const id = window.setTimeout(() => {
      pdfStandSpeichern(datei.id, { letzteSeite: seite }).catch(() => undefined);
    }, 1500);
    return () => window.clearTimeout(id);
  }, [seite, anzahl, datei.id]);

  useEffect(() => {
    const speichern = () => {
      void pdfStandSpeichern(datei.id, { letzteSeite: seiteRef.current }).catch(() => undefined);
    };
    window.addEventListener("pagehide", speichern);
    return () => {
      window.removeEventListener("pagehide", speichern);
      speichern();
    };
  }, [datei.id]);

  // --- Zoom (PDF-03) ---------------------------------------------------------
  const aktuellerMassstab = masse[seite - 1] ? massstab(masse[seite - 1]) : 1;
  function zoomSchritt(richtung: 1 | -1) {
    const basis = Math.round(aktuellerMassstab * 4) / 4;
    const neu = Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, basis + richtung * 0.25));
    setZoom(neu);
    track("pdf_zoom", { stufe: neu });
  }

  // --- Lesezeichen (PDF-04) --------------------------------------------------
  const istLesezeichen = lesezeichen.includes(seite);
  function lesezeichenUmschalten() {
    const neu = istLesezeichen ? lesezeichen.filter((s) => s !== seite) : [...lesezeichen, seite].sort((a, b) => a - b);
    setLesezeichen(neu);
    track("pdf_lesezeichen", { gesetzt: !istLesezeichen });
    pdfStandSpeichern(datei.id, { lesezeichen: neu }).catch((err) => {
      setLesezeichen(lesezeichen);
      fehlerMelden(err, { ort: "pdf_lesezeichen" });
    });
  }

  // --- Textmarker -------------------------------------------------------------
  const nachSeite = useMemo(() => {
    const map = new Map<number, Markierung[]>();
    for (const m of markierungen) map.set(m.seite, [...(map.get(m.seite) ?? []), m]);
    return map;
  }, [markierungen]);

  /** Liest die aktuelle Textauswahl aus – aufgeteilt auf die betroffenen Seiten. */
  const auswahlErfassen = useCallback((): Erfasst[] => {
    const sel = window.getSelection();
    const flaeche = scrollRef.current;
    if (!sel || sel.isCollapsed || sel.rangeCount === 0 || !flaeche) return [];
    const range = sel.getRangeAt(0);
    if (!flaeche.contains(range.commonAncestorContainer)) return [];
    const rects = Array.from(range.getClientRects());
    const seiten = seitenRefs.current
      .map((el, i) => ({ el, nr: i + 1 }))
      .filter((s): s is { el: HTMLDivElement; nr: number } => !!s.el && range.intersectsNode(s.el));
    const ergebnis: Erfasst[] = [];
    for (const { el, nr } of seiten) {
      const rechtecke = rechteckeAusAuswahl(rects, el.getBoundingClientRect());
      if (rechtecke.length === 0) continue;
      const text =
        seiten.length === 1
          ? sel.toString()
          : Array.from(el.querySelectorAll<HTMLElement>(".textLayer span:not(.highlight)"))
              .filter((span) => sel.containsNode(span, true))
              .map((span) => span.dataset.text ?? span.textContent ?? "")
              .join(" ");
      ergebnis.push({ seite: nr, rechtecke, text: text.replace(/\s+/g, " ").trim() });
    }
    return ergebnis;
  }, []);

  const markieren = useCallback(
    (farbe: Farbe) => {
      const erfasst = auswahlErfassen();
      window.getSelection()?.removeAllRanges();
      setAuswahlMenue(null);
      if (erfasst.length === 0) return;
      for (const e of erfasst) {
        const temp: Markierung = { id: `neu-${crypto.randomUUID()}`, seite: e.seite, farbe, rechtecke: e.rechtecke, text: e.text, notiz: null };
        setMarkierungen((l) => [...l, temp]);
        markierungAnlegen(datei.id, { seite: e.seite, farbe, rechtecke: e.rechtecke, text: e.text })
          .then((gespeichert) => setMarkierungen((l) => l.map((m) => (m.id === temp.id ? gespeichert : m))))
          .catch((err) => {
            setMarkierungen((l) => l.filter((m) => m.id !== temp.id));
            meldung("Die Markierung konnte nicht gespeichert werden.");
            fehlerMelden(err, { ort: "pdf_markieren" });
          });
      }
      track("pdf_markiert", { farbe, seiten: erfasst.length, stift: stiftRef.current !== null });
    },
    [auswahlErfassen, datei.id],
  );

  function auswahlPruefen() {
    const sel = window.getSelection();
    if (!sel || sel.isCollapsed || sel.rangeCount === 0) {
      setAuswahlMenue(null);
      return;
    }
    if (auswahlErfassen().length === 0) return;
    if (stiftRef.current) {
      markieren(stiftRef.current);
      return;
    }
    setAktiv(null);
    setAuswahlMenue(menuePosition(sel.getRangeAt(0).getBoundingClientRect()));
  }

  // Touch/Tastatur: Auswahl endet ohne pointerup auf der Fläche → kurz nach der letzten Änderung prüfen
  useEffect(() => {
    let id = 0;
    const aenderung = () => {
      window.clearTimeout(id);
      const sel = window.getSelection();
      if (!sel || sel.isCollapsed) {
        setAuswahlMenue(null);
        return;
      }
      if (zeigerUnten.current) return;
      id = window.setTimeout(() => {
        const s = window.getSelection();
        if (!s || s.isCollapsed || s.rangeCount === 0 || auswahlErfassen().length === 0) return;
        setAktiv(null);
        setAuswahlMenue(menuePosition(s.getRangeAt(0).getBoundingClientRect()));
      }, 450);
    };
    document.addEventListener("selectionchange", aenderung);
    return () => {
      document.removeEventListener("selectionchange", aenderung);
      window.clearTimeout(id);
    };
  }, [auswahlErfassen]);

  // Maus losgelassen (auch außerhalb der Fläche) → Auswahl auswerten
  const auswahlPruefenRef = useRef(auswahlPruefen);
  useEffect(() => {
    auswahlPruefenRef.current = auswahlPruefen;
  });
  useEffect(() => {
    const los = (e: PointerEvent) => {
      if (e.pointerType !== "mouse" || !zeigerUnten.current) return;
      zeigerUnten.current = false;
      scrollRef.current?.querySelectorAll(".textLayer.selecting").forEach((el) => el.classList.remove("selecting"));
      window.setTimeout(() => auswahlPruefenRef.current(), 0);
    };
    window.addEventListener("pointerup", los);
    return () => window.removeEventListener("pointerup", los);
  }, []);

  // Klick neben die Menüs (Leiste, Seitenleiste …) schließt sie
  const menueOffen = auswahlMenue !== null || aktiv !== null;
  useEffect(() => {
    if (!menueOffen) return;
    const daneben = (e: PointerEvent) => {
      const ziel = e.target as HTMLElement;
      if (ziel.closest(".pdf-markier-menue") || scrollRef.current?.contains(ziel)) return;
      setAuswahlMenue(null);
      setAktiv(null);
    };
    document.addEventListener("pointerdown", daneben);
    return () => document.removeEventListener("pointerdown", daneben);
  }, [menueOffen]);

  /** Klick auf eine bestehende Markierung öffnet ihr Menü. */
  function klickAufSeite(e: React.MouseEvent) {
    const sel = window.getSelection();
    if (sel && !sel.isCollapsed) return;
    const seitenEl = (e.target as HTMLElement).closest<HTMLElement>(".pdf-seite");
    const nr = Number(seitenEl?.dataset.seite);
    if (!seitenEl || !nr) {
      setAktiv(null);
      return;
    }
    const box = seitenEl.getBoundingClientRect();
    const x = (e.clientX - box.left) / box.width;
    const y = (e.clientY - box.top) / box.height;
    const getroffen = [...(nachSeite.get(nr) ?? [])].reverse().find((m) => punktTrifft(m.rechtecke, x, y));
    if (!getroffen || getroffen.id.startsWith("neu-")) {
      setAktiv(null);
      return;
    }
    setAuswahlMenue(null);
    const [rx, ry, rw] = getroffen.rechtecke[0];
    setAktiv({
      id: getroffen.id,
      pos: menuePosition({ left: box.left + rx * box.width, top: box.top + ry * box.height, width: rw * box.width, bottom: e.clientY + 12 }),
    });
  }

  function markierungAktualisieren(id: string, aenderung: { farbe?: Farbe; notiz?: string | null }) {
    const vorher = markierungen;
    const notiz = aenderung.notiz === undefined ? undefined : aenderung.notiz?.trim() || null;
    setMarkierungen((l) =>
      l.map((m) => (m.id === id ? { ...m, ...(aenderung.farbe ? { farbe: aenderung.farbe } : {}), ...(notiz !== undefined ? { notiz } : {}) } : m)),
    );
    markierungAendern(id, aenderung).catch((err) => {
      setMarkierungen(vorher);
      meldung("Die Änderung konnte nicht gespeichert werden.", "fehler", () => markierungAktualisieren(id, aenderung));
      fehlerMelden(err, { ort: "pdf_markierung_aendern" });
    });
    track(aenderung.farbe ? "pdf_markierung_farbe" : "pdf_markierung_notiz");
  }

  /** Aufgabe 14: Markierung wird Karteikarte und fliegt zur Karteikarten-Ablage in der Symbolleiste */
  async function alsKarte(m: Markierung, notiz: string) {
    const quelle = document.querySelector(".pdf-markier-menue.gross");
    const ziel = document.querySelector('.rail a[href="/karteikarten"], .mobilnav a[href="/karteikarten"]');
    // Sofort fliegen lassen (die Kopie bleibt, auch wenn das Menü schließt); scheitert das Speichern, kommt eine Meldung
    void ablegen(quelle, ziel);
    setAktiv(null);
    try {
      const { stapelName } = await markierungAlsKarte(m.id, notiz);
      track("pdf_markierung_karte", {});
      meldung(`Neue Karte im Stapel „${stapelName}“.`, "hinweis");
    } catch (err) {
      meldung(err instanceof Error && err.message ? `Die Karte ließ sich nicht anlegen. ${err.message}` : "Die Karte ließ sich nicht anlegen.", "fehler", () => alsKarte(m, notiz));
    }
  }

  function markierungEntfernen(m: Markierung) {
    if (m.id.startsWith("neu-")) return;
    const vorher = markierungen;
    setMarkierungen((l) => l.filter((x) => x.id !== m.id));
    setAktiv(null);
    markierungLoeschen(m.id).catch((err) => {
      setMarkierungen(vorher);
      meldung("Die Markierung konnte nicht gelöscht werden.", "fehler", () => markierungEntfernen(m));
      fehlerMelden(err, { ort: "pdf_markierung_loeschen" });
    });
    track("pdf_markierung_geloescht");
  }

  /** Aufgabe 17, Schritt 7b: alle Markierungen als Karten, Satz mit Rückgängig am Ort (7 s) */
  async function kartenAusAllen() {
    if (kartenLaufen) return;
    setKartenLaufen(true);
    try {
      const r = await kartenAusMarkierungen(datei.id);
      track("pdf_karten_aus_markierungen", { anzahl: r.karteIds.length });
      const n = r.karteIds.length;
      setSatz({
        text: n === 0 ? "Zu allen Markierungen gibt es schon Karten." : `${n === 1 ? "1 Karte" : `${n} Karten`} im Stapel ${r.stapelName} angelegt.`,
        karteIds: r.karteIds,
      });
    } catch (err) {
      fehlerMelden(err, { ort: "pdf_karten_aus_markierungen" });
      meldung("Die Karten ließen sich nicht anlegen.", "fehler", () => kartenAusAllen());
    } finally {
      setKartenLaufen(false);
    }
  }

  useEffect(() => {
    if (!satz) return;
    zurueck.current?.focus({ preventScroll: true });
    const id = window.setTimeout(() => setSatz(null), 7000);
    return () => window.clearTimeout(id);
  }, [satz]);

  function erklaeren() {
    const auswahl = window.getSelection()?.toString().trim();
    studioOeffnen(auswahl ? `Erklär mir diese Stelle aus ${datei.name}: ${auswahl}` : `Erklär mir Seite ${seite} aus ${datei.name}.`);
  }

  function stiftUmschalten(farbe?: Farbe) {
    setAuswahlMenue(null);
    if (!farbe && stift) {
      setStift(null);
      return;
    }
    const neu = farbe ?? gespeicherteFarbe();
    setStift(neu);
    try {
      window.localStorage.setItem(STIFT_SPEICHER, neu);
    } catch {
      // ohne Speicher eben nur für diese Sitzung
    }
    // Bereits ausgewählter Text wird sofort markiert
    if (auswahlErfassen().length > 0) markieren(neu);
  }

  // --- Notizen zur PDF ---------------------------------------------------------
  function notizOeffnen(id: string) {
    track("pdf_notiz_geoeffnet");
    inZweiterAnsichtOeffnen(`/notizen?id=${id}`, "rechts");
  }

  async function neueNotiz() {
    setNotizLaeuft(true);
    try {
      const n = await notizZuPdfAnlegen(datei.id);
      setNotizen((l) => [{ id: n.id, titel: n.titel, vorschau: "", seiten: [] }, ...l]);
      track("pdf_notiz_angelegt");
      inZweiterAnsichtOeffnen(`/notizen?id=${n.id}`, "rechts");
    } catch (err) {
      fehlerMelden(err, { ort: "pdf_notiz_anlegen" });
      meldung("Die Notiz konnte nicht angelegt werden.", "fehler", () => neueNotiz());
    } finally {
      setNotizLaeuft(false);
    }
  }

  function alleKopieren() {
    const text = markierungenAlsText(datei.name, markierungen);
    navigator.clipboard
      ?.writeText(text)
      .then(() => track("pdf_markierungen_kopiert", { anzahl: markierungen.length }))
      .catch(() => meldung("Kopieren hat nicht geklappt.", "fehler", () => alleKopieren()));
  }

  const aktiveMarkierung = aktiv ? markierungen.find((m) => m.id === aktiv.id) ?? null : null;

  // --- Suche (PDF-06) --------------------------------------------------------
  const seitenText = useCallback(
    async (nr: number): Promise<string[]> => {
      const vorhanden = textCache.current.get(nr);
      if (vorhanden) return vorhanden;
      if (!doc) return [];
      const p = await doc.getPage(nr);
      const inhalt = await p.getTextContent();
      const texte = inhalt.items.map((it) => ("str" in it ? it.str : ""));
      textCache.current.set(nr, texte);
      return texte;
    },
    [doc],
  );

  // UniVerse Studio: aktuelle Seite melden (Strg+J kennt dann PDF und Seite)
  useEffect(() => {
    studioMelden({ pdf: { id: datei.id, seite } });
  }, [datei.id, seite]);
  useEffect(() => () => studioMelden({ pdf: null }), []);

  // Text der PDF einmal speichern, damit UniVerse Studio die ganze PDF lesen kann
  useEffect(() => {
    if (!doc || eingelesen >= doc.numPages) return;
    let abgebrochen = false;
    const id = window.setTimeout(async () => {
      let block: { seite: number; text: string }[] = [];
      for (let nr = 1; nr <= doc.numPages; nr++) {
        if (abgebrochen) return;
        const texte = await seitenText(nr).catch(() => [] as string[]);
        block.push({ seite: nr, text: texte.join(" ").replace(/\s+/g, " ").trim() });
        if (block.length === 40 || nr === doc.numPages) {
          const teil = block;
          block = [];
          await quelleSeitenSpeichern(datei.id, teil).catch((err) => fehlerMelden(err, { ort: "pdf_einlesen" }));
        }
      }
      track("pdf_eingelesen", { seiten: doc.numPages });
    }, 2500);
    return () => {
      abgebrochen = true;
      window.clearTimeout(id);
    };
  }, [doc, eingelesen, datei.id, seitenText]);

  const normSuche = suchText.trim().toLocaleLowerCase("de-DE");
  const treffer = normSuche.length >= 2 && gefundeneTreffer.suche === normSuche ? gefundeneTreffer.liste : [];

  useEffect(() => {
    if (!doc || normSuche.length < 2) return;
    let abgebrochen = false;
    const id = window.setTimeout(async () => {
      setSucht(true);
      const gefunden: Treffer[] = [];
      for (let nr = 1; nr <= doc.numPages; nr++) {
        const texte = await seitenText(nr);
        if (abgebrochen) return;
        let laufend = 0;
        for (const t of texte) {
          for (let k = vorkommen(t, normSuche).length; k > 0; k--) gefunden.push({ seite: nr, nr: laufend++ });
        }
      }
      if (abgebrochen) return;
      setSucht(false);
      setTreffer({ suche: normSuche, liste: gefunden });
      const ab = gefunden.findIndex((t) => t.seite >= seiteRef.current);
      setTrefferIndex(ab === -1 ? 0 : ab);
      if (gefunden.length) zuSeite(gefunden[ab === -1 ? 0 : ab].seite);
      track("pdf_gesucht", { treffer: gefunden.length });
    }, 300);
    return () => {
      abgebrochen = true;
      window.clearTimeout(id);
    };
  }, [doc, normSuche, seitenText, zuSeite]);

  function trefferWechseln(richtung: 1 | -1) {
    if (treffer.length === 0) return;
    const neu = (trefferIndex + richtung + treffer.length) % treffer.length;
    setTrefferIndex(neu);
    zuSeite(treffer[neu].seite);
  }

  // --- Tastatur (PDF-02, PDF-06) -------------------------------------------
  useEffect(() => {
    const taste = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "f") {
        e.preventDefault();
        setSuchOffen(true);
        requestAnimationFrame(() => suchFeld.current?.select());
        return;
      }
      if (e.target instanceof HTMLElement && e.target.closest("input, select, textarea")) return;
      if (e.key === "Escape") {
        setVollbild(false);
        setStift(null);
        setAuswahlMenue(null);
        setAktiv(null);
        return;
      }
      if (e.key === "ArrowRight" || e.key === "PageDown") {
        e.preventDefault();
        zuSeite(seiteRef.current + 1);
      } else if (e.key === "ArrowLeft" || e.key === "PageUp") {
        e.preventDefault();
        zuSeite(seiteRef.current - 1);
      }
    };
    window.addEventListener("keydown", taste);
    return () => window.removeEventListener("keydown", taste);
  }, [zuSeite]);

  const aktiverTreffer = suchOffen ? treffer[trefferIndex] : undefined;
  const zoomOptionen = useMemo(
    () => (typeof zoom === "number" && !ZOOM_STUFEN.includes(zoom) ? [...ZOOM_STUFEN, zoom].sort((a, b) => a - b) : ZOOM_STUFEN),
    [zoom],
  );

  return (
    <div
      ref={readerRef}
      className={`pdf-reader ${vollbild ? "vollbild" : ""}`}
      style={{ "--mark-farbe": fachFarbe ?? "var(--text-2)" } as React.CSSProperties}
    >
      <div className="pdf-leiste" role="toolbar" aria-label="PDF-Steuerung">
        <Link href="/pdf-reader" className="knopf leise klein nur-symbol pdf-zurueck" aria-label="Alle PDFs" title="Alle PDFs">
          <Icon name="pfeil-links" groesse={16} />
        </Link>
        {kopf ?? (
          <span className="pdf-name" title={datei.name}>
            {datei.name}
          </span>
        )}

        <div className="pdf-gruppe">
          <button type="button" className="knopf leise klein nur-symbol" aria-label="Vorherige Seite" onClick={() => zuSeite(seite - 1)} disabled={seite <= 1}>
            <Icon name="pfeil-links" groesse={16} />
          </button>
          <span className="pdf-seitenzahl">
            <input
              className="field"
              inputMode="numeric"
              aria-label="Seitenzahl"
              value={seiteEingabe}
              onChange={(e) => setSeiteEingabe(e.target.value.replace(/\D/g, ""))}
              onKeyDown={(e) => {
                if (e.key === "Enter") zuSeite(Number(seiteEingabe) || 1);
              }}
              onBlur={() => setSeiteEingabe(String(seite))}
            />
            / {anzahl || "…"}
          </span>
          <button
            type="button"
            className="knopf leise klein nur-symbol"
            aria-label="Nächste Seite"
            onClick={() => zuSeite(seite + 1)}
            disabled={seite >= anzahl}
          >
            <Icon name="pfeil-rechts" groesse={16} />
          </button>
        </div>

        <div className="pdf-gruppe">
          <button type="button" className="knopf leise klein nur-symbol" aria-label="Verkleinern" onClick={() => zoomSchritt(-1)} disabled={aktuellerMassstab <= MIN_ZOOM}>
            <Icon name="minus" groesse={16} />
          </button>
          <ZoomMenue wert={zoom} stufen={zoomOptionen} beiWahl={setZoom} />
          <button type="button" className="knopf leise klein nur-symbol" aria-label="Vergrößern" onClick={() => zoomSchritt(1)} disabled={aktuellerMassstab >= MAX_ZOOM}>
            <Icon name="plus" groesse={16} />
          </button>
        </div>

        <div className="pdf-gruppe">
          <span className="segment pdf-ansicht-wahl" role="group" aria-label="Ansicht">
            <button
              type="button"
              aria-pressed={!seitenweise}
              title="Alle Seiten untereinander, fließend scrollen"
              onClick={() => seitenweise && ansichtUmschalten()}
            >
              Scrollen
            </button>
            <button
              type="button"
              aria-pressed={seitenweise}
              title="Seite für Seite blättern (Pfeile, Pfeiltasten oder Mausrad am Seitenende)"
              onClick={() => !seitenweise && ansichtUmschalten()}
            >
              Seiten
            </button>
          </span>
          <button
            type="button"
            className="knopf leise klein nur-symbol"
            aria-pressed={vollbild}
            aria-label={vollbild ? "Vollbild beenden" : "Vollbild"}
            title={vollbild ? "Vollbild beenden (Esc)" : "Vollbild"}
            onClick={vollbildUmschalten}
          >
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="butt" strokeLinejoin="miter" aria-hidden>
              {vollbild ? <path d="M9 3v6H3M15 3v6h6M9 21v-6H3M15 21v-6h6" /> : <path d="M3 9V3h6M21 9V3h-6M3 15v6h6M21 15v6h-6" />}
            </svg>
          </button>
        </div>

        <div className="pdf-gruppe">
          <button
            type="button"
            className="knopf leise klein nur-symbol"
            aria-label="Markdown-Link zu dieser Seite kopieren"
            title="Markdown-Link zu dieser Seite kopieren"
            disabled={anzahl === 0}
            onClick={() => {
              void navigator.clipboard.writeText(pdfMarkdownLink(datei.name, datei.id, seiteRef.current, window.location.origin))
                .catch(() => meldung("Kopieren hat nicht geklappt."));
            }}
          >
            <Icon name="link" groesse={16} />
          </button>
        </div>

        <div className="pdf-gruppe pdf-stift-gruppe">
          <button
            type="button"
            className="knopf leise klein nur-symbol pdf-stift"
            aria-label={stift ? "Textmarker ausschalten" : "Textmarker einschalten"}
            title={stift ? "Textmarker aus (Esc)" : "Textmarker: ausgewählter Text wird sofort markiert"}
            aria-pressed={stift !== null}
            onPointerDown={(e) => e.preventDefault()}
            onClick={() => stiftUmschalten()}
            disabled={anzahl === 0}
          >
            <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinejoin="miter" aria-hidden>
              <path d="m9 15 6.5-11.2a1.6 1.6 0 0 1 2.2-.6l1.9 1.1a1.6 1.6 0 0 1 .6 2.2L13.7 17.7Z" />
              <path d="m9 15-1.4 2.4 1.2 2.6 3.6.3 1.3-2.6" />
              <path d="M3 21h6" className="pdf-stift-strich" />
            </svg>
          </button>
        </div>

        {/* FEA-179: am Desktop oben; am Tablet sitzt die Aktion in der Leiste unten.
            FEA-189: erst ab zwei Markierungen, für eine reicht die Schnellwahl unter der Auswahl. */}
        {sammelbar >= 2 && (
          <div className="pdf-gruppe pdf-karten-gruppe">
            <button
              type="button"
              className="knopf leise klein"
              onClick={() => void kartenAusAllen()}
              disabled={kartenLaufen}
              aria-busy={kartenLaufen}
              title="Aus allen Markierungen Karteikarten anlegen, doppelte entstehen nicht"
            >
              Karten aus {sammelbar} Markierungen
            </button>
          </div>
        )}

        <div className="pdf-gruppe">
          <button
            type="button"
            className="knopf leise klein nur-symbol pdf-lesezeichen"
            aria-label={istLesezeichen ? "Lesezeichen entfernen" : "Lesezeichen setzen"}
            title={istLesezeichen ? "Lesezeichen entfernen" : "Lesezeichen auf dieser Seite"}
            aria-pressed={istLesezeichen}
            onClick={lesezeichenUmschalten}
            disabled={anzahl === 0}
          >
            <svg width="16" height="16" viewBox="0 0 24 24" fill={istLesezeichen ? "currentColor" : "none"} stroke="currentColor" strokeWidth="1.5" strokeLinejoin="miter" aria-hidden>
              <path d="M6 3h12v18l-6-4-6 4Z" />
            </svg>
          </button>
          <button
            type="button"
            className="knopf leise klein nur-symbol"
            aria-pressed={seitenleiste}
            aria-label="Markierungen und Lesezeichen"
            title="Markierungen und Lesezeichen"
            aria-expanded={seitenleiste}
            onClick={() => setSeitenleiste((s) => !s)}
          >
            <Icon name="menue" groesse={16} />
          </button>
          <button
            type="button"
            className="knopf leise klein nur-symbol"
            aria-label="Im PDF suchen (Strg+F)"
            title="Suchen (Strg+F)"
            onClick={() => {
              setSuchOffen((o) => !o);
              requestAnimationFrame(() => suchFeld.current?.focus());
            }}
          >
            <Icon name="suchen" groesse={16} />
          </button>
        </div>
      </div>
      {/* Aufgabe 14: Lesefortschritt als Goldlinie unter der Leiste */}
      {anzahl > 1 && <GoldLinie className="pdf-fortschritt" wert={seite / anzahl} label={`Seite ${seite} von ${anzahl}`} />}

      {suchOffen && (
        <div className="pdf-suche">
          <input
            ref={suchFeld}
            className="field"
            type="search"
            placeholder="Im PDF suchen …"
            value={suchText}
            onChange={(e) => setSuchText(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") trefferWechseln(e.shiftKey ? -1 : 1);
              if (e.key === "Escape") setSuchOffen(false);
            }}
          />
          <span className="pdf-treffer" aria-live="polite">
            {normSuche.length < 2
              ? ""
              : sucht
                ? "Sucht …"
                : treffer.length === 0
                  ? "Keine Treffer"
                  : `Treffer ${trefferIndex + 1} von ${treffer.length}`}
          </span>
          <button type="button" className="knopf leise klein nur-symbol" aria-label="Vorheriger Treffer" onClick={() => trefferWechseln(-1)} disabled={!treffer.length}>
            <Icon name="hoch" groesse={16} />
          </button>
          <button type="button" className="knopf leise klein nur-symbol" aria-label="Nächster Treffer" onClick={() => trefferWechseln(1)} disabled={!treffer.length}>
            <Icon name="runter" groesse={16} />
          </button>
          <button type="button" className="knopf leise klein nur-symbol" aria-label="Suche schließen" onClick={() => setSuchOffen(false)}>
            <Icon name="schliessen" groesse={16} />
          </button>
        </div>
      )}

      <div className={`pdf-koerper ${seitenleiste ? "mit-leiste" : ""}`}>
        {seitenleiste && (
          <aside className="pdf-seitenleiste" aria-label="Markierungen und Lesezeichen">
            <div className="segment pdf-leisten-tabs" role="tablist" aria-label="Seitenleiste">
              <button
                type="button"
                role="tab"
                aria-selected={leistenTab === "notizen"}
                title="Notizen zu dieser PDF"
                onClick={() => setLeistenTab("notizen")}
              >
                <Icon name="notizen" groesse={16} />
                <span className="vh">Notizen </span>
                <span className="zahl">{notizen.length}</span>
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={leistenTab === "markierungen"}
                title="Markierungen"
                onClick={() => setLeistenTab("markierungen")}
              >
                <Icon name="markieren" groesse={16} />
                <span className="vh">Markierungen </span>
                <span className="zahl">{markierungen.length}</span>
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={leistenTab === "lesezeichen"}
                title="Lesezeichen"
                onClick={() => setLeistenTab("lesezeichen")}
              >
                <Icon name="lesezeichen" groesse={16} />
                <span className="vh">Lesezeichen </span>
                <span className="zahl">{lesezeichen.length}</span>
              </button>
            </div>
            {leistenTab === "notizen" ? (
              <div className="pdf-notizen">
                <button type="button" className="knopf neben klein pdf-notiz-neu" disabled={notizLaeuft} aria-busy={notizLaeuft} onClick={() => void neueNotiz()}>
                  <Icon name="plus" groesse={16} />
                  Notiz zu dieser PDF
                </button>
                {notizen.length === 0 ? (
                  <p className="pdf-leer">
                    Noch keine Notiz verlinkt diese PDF. Leg eine an, oder verlinke die PDF in einer Notiz über „[[ ]] Verlinken“.
                  </p>
                ) : (
                  <ul>
                    {notizen.map((n) => (
                      <li key={n.id}>
                        <button type="button" onClick={() => notizOeffnen(n.id)} title="Daneben öffnen">
                          <span className="pdf-notiz-titel">{n.titel || "Unbenannte Notiz"}</span>
                          {n.vorschau && <span className="pdf-notiz-vorschau">{n.vorschau}</span>}
                        </button>
                        {n.seiten && n.seiten.length > 0 && (
                          <span className="pdf-notiz-seiten">
                            {n.seiten.map((s) => (
                              <button key={s} type="button" className={`tag ${s === seite ? "tag-accent" : ""}`} title={`Zu Seite ${s} springen`} onClick={() => zuSeite(s, "smooth")}>
                                S. {s}
                              </button>
                            ))}
                          </span>
                        )}
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            ) : leistenTab === "markierungen" ? (
              <MarkierungsListe
                quelle={datei.name}
                markierungen={markierungen}
                seite={seite}
                onSpringen={(m) => zuSeite(m.seite, "smooth")}
                onLoeschen={markierungEntfernen}
                onKopieren={alleKopieren}
              />
            ) : lesezeichen.length === 0 ? (
              <p className="pdf-leer">Noch keine Lesezeichen. Setze eins mit dem Lesezeichen-Symbol oben.</p>
            ) : (
              <ul>
                {lesezeichen.map((s) => (
                  <li key={s}>
                    <button type="button" className={s === seite ? "aktiv" : ""} onClick={() => zuSeite(s)}>
                      <Icon name="lesezeichen" groesse={14} />
                      Seite {s}
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </aside>
        )}

        <div
          className={`pdf-flaeche ${stift ? "stift-an" : ""} ${seitenweise ? "seitenweise" : ""}`}
          ref={scrollRef}
          onScroll={beimScrollen}
          onWheel={beimRad}
          // Per Tab erreichbar, damit man die Seiten auch mit Pfeiltasten scrollen kann (axe: scrollable-region-focusable)
          tabIndex={0}
          role="region"
          aria-label="PDF-Seiten"
          onPointerDown={(e) => {
            if (e.pointerType !== "mouse" || e.button !== 0) return;
            zeigerUnten.current = true;
            (e.target as HTMLElement).closest(".textLayer")?.classList.add("selecting");
          }}
          onClick={klickAufSeite}
        >
          {ladeFehler && (
            <Zustand art="fehler" region ebene={2} titel="Die PDF lässt sich nicht öffnen." aktion={<Link href="/pdf-reader" className="knopf leise klein">Alle PDFs</Link>}>
              {ladeFehler}
            </Zustand>
          )}
          {!ladeFehler && !doc && <p className="pdf-laden">PDF wird geladen …</p>}
          {doc &&
            masse.map((m, i) =>
              seitenweise && i !== seite - 1 ? null : (
              <PdfSeite
                key={i}
                ref={(el) => {
                  seitenRefs.current[i] = el;
                }}
                doc={doc}
                nummer={i + 1}
                masse={m}
                massstab={massstab(m)}
                wurzel={scrollRef}
                suche={suchOffen ? normSuche : ""}
                aktiverTreffer={aktiverTreffer?.seite === i + 1 ? aktiverTreffer.nr : -1}
                markierungen={nachSeite.get(i + 1) ?? KEINE_MARKIERUNGEN}
                aktiveMarkierung={aktiv?.id ?? null}
                markFarbe={fachFarbe}
              />
              ),
            )}
        </div>

      </div>

      {anzahl > 0 && (
        <div className="pdf-werkzeuge" role="toolbar" aria-label="Werkzeuge">
          <button
            type="button"
            className="pdf-wz"
            aria-label="Markieren"
            title="Markieren: ausgewählter Text wird sofort markiert"
            aria-pressed={stift !== null}
            onPointerDown={(e) => e.preventDefault()}
            onClick={() => stiftUmschalten()}
          >
            <Icon name="markieren" groesse={16} />
          </button>
          <span className="pdf-wz-trenner" aria-hidden />
          {sammelbar >= 2 && (
            <button type="button" className="pdf-wz text" onClick={() => void kartenAusAllen()} disabled={kartenLaufen} aria-busy={kartenLaufen}>
              Karten aus {sammelbar} Markierungen
            </button>
          )}
          <button type="button" className="pdf-wz text" onPointerDown={(e) => e.preventDefault()} onClick={erklaeren}>
            Erklären
          </button>
        </div>
      )}
      {satz && (
        <div className="al-satz pdf-satz" role="status" aria-live="polite">
          <p>{satz.text}</p>
          {satz.karteIds.length > 0 && (
            <button
              ref={zurueck}
              type="button"
              className="knopf leise klein"
              onClick={() => {
                const ids = satz.karteIds;
                setSatz(null);
                Promise.all(ids.map((id) => karteLoeschen(id))).catch((err) => fehlerMelden(err, { ort: "pdf_karten_rueckgaengig" }));
              }}
            >
              Rückgängig
            </button>
          )}
        </div>
      )}
      {auswahlMenue && <AuswahlMenue pos={auswahlMenue} onMarkieren={() => markieren(gespeicherteFarbe())} onKopieren={() => {
        const text = window.getSelection()?.toString() ?? "";
        void navigator.clipboard?.writeText(text).catch(() => undefined);
        setAuswahlMenue(null);
      }} />}
      {aktiv && aktiveMarkierung && (
        <MarkierungMenue
          key={aktiveMarkierung.id}
          markierung={aktiveMarkierung}
          pos={aktiv.pos}
          onNotiz={(n) => markierungAktualisieren(aktiveMarkierung.id, { notiz: n })}
          onLoeschen={() => markierungEntfernen(aktiveMarkierung)}
          onKarte={(notiz) => void alsKarte(aktiveMarkierung, notiz)}
          onSchliessen={() => setAktiv(null)}
        />
      )}
    </div>
  );
}

type SeitenProps = {
  doc: PDFDocumentProxy;
  nummer: number;
  masse: Masse;
  massstab: number;
  wurzel: React.RefObject<HTMLDivElement | null>;
  suche: string;
  aktiverTreffer: number;
  markierungen: Markierung[];
  aktiveMarkierung: string | null;
  markFarbe: string | null;
  ref: (el: HTMLDivElement | null) => void;
};

/** Eine Seite: wird nur gerendert, solange sie in der Nähe des sichtbaren Bereichs ist. */
const PdfSeite = memo(function PdfSeite({
  doc,
  nummer,
  masse,
  massstab,
  wurzel,
  suche,
  aktiverTreffer,
  markierungen,
  aktiveMarkierung,
  markFarbe,
  ref,
}: SeitenProps) {
  const box = useRef<HTMLDivElement | null>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const textEbene = useRef<HTMLDivElement>(null);
  const [nah, setNah] = useState(false);
  const [textFertig, setTextFertig] = useState(0);
  const sollScrollen = useRef(false);

  useEffect(() => {
    sollScrollen.current = aktiverTreffer !== -1;
  }, [suche, aktiverTreffer]);

  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const beobachter = new IntersectionObserver(([e]) => setNah(e.isIntersecting), {
      root: wurzel.current,
      rootMargin: "1200px 0px",
    });
    beobachter.observe(el);
    return () => beobachter.disconnect();
  }, [wurzel]);

  useEffect(() => {
    const c = canvas.current;
    const t = textEbene.current;
    if (!nah || !c || !t) {
      // Speicher freigeben, wenn die Seite weit weg ist
      if (c) {
        c.width = 0;
        c.height = 0;
      }
      if (t) t.replaceChildren();
      return;
    }
    let abgebrochen = false;
    let aufgabe: RenderTask | null = null;
    let textLayer: { cancel: () => void } | null = null;
    (async () => {
      try {
        const pdfjs = await pdfjsLaden();
        const page = await doc.getPage(nummer);
        if (abgebrochen) return;
        const viewport = page.getViewport({ scale: massstab });
        const dpr = Math.min(window.devicePixelRatio || 1, 2.5);
        c.width = Math.floor(viewport.width * dpr);
        c.height = Math.floor(viewport.height * dpr);
        aufgabe = page.render({
          canvas: c,
          viewport,
          transform: dpr !== 1 ? [dpr, 0, 0, dpr, 0, 0] : undefined,
        });
        await aufgabe.promise;
        if (abgebrochen) return;
        t.replaceChildren();
        const layer = new pdfjs.TextLayer({ textContentSource: page.streamTextContent(), container: t, viewport });
        textLayer = layer;
        await layer.render();
        // Wie im pdf.js-Viewer: verhindert, dass die Auswahl in Lücken zwischen Zeilen springt
        const ende = document.createElement("div");
        ende.className = "endOfContent";
        t.append(ende);
        if (!abgebrochen) setTextFertig((n) => n + 1);
      } catch {
        // Abgebrochene Renderings (Zoom/Scrollen) sind normal.
      }
    })();
    return () => {
      abgebrochen = true;
      aufgabe?.cancel();
      textLayer?.cancel();
    };
  }, [nah, doc, nummer, massstab]);

  // Suchtreffer markieren (PDF-06)
  useEffect(() => {
    const t = textEbene.current;
    if (!t) return;
    const spans = Array.from(t.children).filter((k): k is HTMLSpanElement => k instanceof HTMLSpanElement);
    let laufend = 0;
    for (const span of spans) {
      const text = span.dataset.text ?? span.textContent ?? "";
      if (span.dataset.text === undefined) span.dataset.text = text;
      const stellen = suche ? vorkommen(text, suche) : [];
      if (stellen.length === 0) {
        if (span.childElementCount > 0) span.textContent = text;
        continue;
      }
      const teile: Node[] = [];
      let pos = 0;
      for (const s of stellen) {
        if (s > pos) teile.push(document.createTextNode(text.slice(pos, s)));
        const mark = document.createElement("span");
        mark.className = `highlight appended${laufend === aktiverTreffer ? " selected" : ""}`;
        mark.textContent = text.slice(s, s + suche.length);
        teile.push(mark);
        pos = s + suche.length;
        laufend++;
      }
      if (pos < text.length) teile.push(document.createTextNode(text.slice(pos)));
      span.replaceChildren(...teile);
    }
    const markiert = t.querySelector(".highlight.selected");
    if (markiert && sollScrollen.current) {
      sollScrollen.current = false;
      markiert.scrollIntoView({ block: "center", inline: "nearest" });
    }
  }, [suche, aktiverTreffer, textFertig]);

  const breite = Math.floor(masse.breite * massstab);
  const hoehe = Math.floor(masse.hoehe * massstab);

  return (
    <div
      ref={(el) => {
        box.current = el;
        ref(el);
      }}
      className="pdf-seite"
      data-seite={nummer}
      style={
        {
          width: breite,
          height: hoehe,
          "--total-scale-factor": massstab,
          "--scale-round-x": "1px",
          "--scale-round-y": "1px",
        } as React.CSSProperties
      }
    >
      <canvas ref={canvas} style={{ width: breite, height: hoehe }} aria-label={`Seite ${nummer}`} />
      {markierungen.length > 0 && (
        <div
          className="pdf-markierungen"
          data-theme="hochschule"
          style={{ "--mark-farbe": markFarbe ?? "var(--text-2)" } as React.CSSProperties}
          aria-hidden
        >
          {markierungen.map((m) =>
            m.rechtecke.map(([x, y, w, h], k) => (
              <div
                key={`${m.id}-${k}`}
                className={`pdf-marker ${m.id === aktiveMarkierung ? "aktiv" : ""} ${m.notiz ? "mit-notiz" : ""}`}
                style={{
                  left: `${x * 100}%`,
                  top: `${y * 100}%`,
                  width: `${w * 100}%`,
                  height: `${h * 100}%`,
                }}
              />
            )),
          )}
        </div>
      )}
      <div ref={textEbene} className="textLayer" />
    </div>
  );
});
