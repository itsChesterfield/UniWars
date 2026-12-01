"use client";

import { positionLesen, positionMerken } from "@/lib/dateiablage/fortsetzen";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { praesentationFachSetzen, praesentationLoeschen, praesentationSpeichern } from "@/app/(hubs)/praesentationen/actions";
import { DreiPunkteMenue } from "@/components/hubs/drei-punkte-menue";
import { Icon } from "@/components/nav-icon";
import { BildAuswahl } from "@/components/hubs/bild-auswahl";
import { FolieAnsicht } from "@/components/praesentationen/folie-ansicht";
import { useAutoSpeichern } from "@/lib/hubs/auto-speichern";
import {
  DESIGNS,
  LAYOUTS,
  MAX_FOLIEN,
  duplizieren,
  neueFolie,
  probeStand,
  verschieben,
  zeitLesen,
  zeitText,
  ZU_LANG,
  type Design,
  type Folie,
  type Layout,
} from "@/lib/praesentationen/folien";
import type { FachOption } from "@/lib/fach-option";
import { fehlerMelden, track } from "@/lib/analytics";
import { SpeicherStatusAnzeige } from "@/components/bewegung/speicher-status";
import { inDenPapierkorb, rueckfrage } from "@/components/rueckfrage";
import { meldung } from "@/components/meldung";
import { GoldLinie } from "@/components/bewegung/gold-fuellung";

type Aenderung = { titel: string; design: Design; folien: Folie[] };

export function PraesentationsEditor({
  id,
  userId,
  darfBilderEinfuegen,
  startTitel,
  startFachId,
  startDesign,
  startFolien,
  faecher,
  istNeu,
}: {
  id: string;
  userId: string;
  darfBilderEinfuegen: boolean;
  startTitel: string;
  startFachId: string | null;
  startDesign: Design;
  startFolien: Folie[];
  faecher: FachOption[];
  istNeu: boolean;
}) {
  const router = useRouter();
  const [titel, setTitel] = useState(startTitel);
  const [fachId, setFachId] = useState(startFachId);
  const [design, setDesign] = useState(startDesign);
  const [folien, setFolien] = useState<Folie[]>(startFolien.length ? startFolien : [neueFolie("TITEL", startTitel)]);
  const [ausgewaehlt, setAktivId] = useState<string | null>(null);
  const [gemerkt, setGemerkt] = useState<string | null>(null);
  useEffect(() => {
    const position = positionLesen(userId, id);
    if (position?.art === "praesentation") {
      const timer = window.setTimeout(() => setGemerkt(position.folieId), 0);
      return () => window.clearTimeout(timer);
    }
  }, [userId, id]);
  const aktivId = ausgewaehlt ?? gemerkt ?? folien[0].id;
  useEffect(() => {
    if (ausgewaehlt) positionMerken(userId, id, { art: "praesentation", folieId: ausgewaehlt });
  }, [ausgewaehlt, userId, id]);
  const [kontext, setKontext] = useState<{ index: number; x: number; y: number } | null>(null);
  const [ziehen, setZiehen] = useState<number | null>(null);
  const [ziel, setZiel] = useState<number | null>(null);
  const [bildFuer, setBildFuer] = useState<string | null>(null);
  const [praesentieren, setPraesentieren] = useState<number | null>(null);
  // Aufgabe 14: Probelauf mit Zeit pro Folie, danach die Zeitplan-Tabelle
  const [probelauf, setProbelauf] = useState(false);
  const [zeitplan, setZeitplan] = useState(false);
  const { status, aendern } = useAutoSpeichern<Aenderung>((a) => praesentationSpeichern(id, a));

  const aktivIndex = Math.max(0, folien.findIndex((f) => f.id === aktivId));
  const aktiv = folien[aktivIndex];

  const folienAendern = useCallback(
    (neu: Folie[]) => {
      setFolien(neu);
      aendern({ folien: neu });
    },
    [aendern],
  );

  function folieAendern(teil: Partial<Folie>) {
    folienAendern(folien.map((f) => (f.id === aktiv.id ? { ...f, ...teil } : f)));
  }

  // PRÄ-03: Folien verwalten
  function hinzufuegen(layout: Layout) {
    if (folien.length >= MAX_FOLIEN) return;
    const neu = neueFolie(layout);
    const liste = [...folien];
    liste.splice(aktivIndex + 1, 0, neu);
    folienAendern(liste);
    setAktivId(neu.id);
    track("folie_angelegt", { layout });
  }

  function folieDuplizieren(index: number) {
    setKontext(null);
    if (folien.length >= MAX_FOLIEN) return;
    const kopie = duplizieren(folien[index]);
    const liste = [...folien];
    liste.splice(index + 1, 0, kopie);
    folienAendern(liste);
    setAktivId(kopie.id);
  }

  async function folieLoeschen(index: number) {
    setKontext(null);
    if (folien.length <= 1) {
      meldung("Eine Präsentation braucht mindestens eine Folie.", "hinweis");
      return;
    }
    if (!(await rueckfrage({ titel: `Folie ${index + 1} löschen?`, ja: "Löschen", gefahr: true }))) return;
    const liste = folien.filter((_, i) => i !== index);
    folienAendern(liste);
    setAktivId(liste[Math.min(index, liste.length - 1)].id);
  }

  async function entfernen(bestaetigt = false) {
    if (!bestaetigt && !(await inDenPapierkorb(`Die Präsentation „${titel}“`))) return;
    try {
      await praesentationLoeschen(id);
      track("praesentation_geloescht");
      router.push("/praesentationen");
    } catch (err) {
      fehlerMelden(err, { ort: "praesentation_loeschen" });
      meldung("Löschen hat nicht geklappt.", "fehler", () => entfernen(true));
    }
  }

  useEffect(() => {
    if (!kontext) return;
    const zu = () => setKontext(null);
    window.addEventListener("click", zu);
    return () => window.removeEventListener("click", zu);
  }, [kontext]);

  return (
    <div className="prae-seite">
      <Link href="/praesentationen" className="knopf leise klein zurueck-link">
        <Icon name="pfeil-links" groesse={16} />
        Alle Präsentationen
      </Link>
      <div className="txt-kopf">
        <input
          className="txt-titel"
          value={titel}
          aria-label="Name der Präsentation"
          maxLength={200}
          autoFocus={istNeu}
          onFocus={(e) => {
            if (istNeu) e.target.select();
          }}
          onChange={(e) => {
            setTitel(e.target.value);
            aendern({ titel: e.target.value });
          }}
        />
        <div className="txt-kopf-aktionen">
          <SpeicherStatusAnzeige status={status} />
          <select
            className="txt-fach"
            aria-label="Fach"
            value={fachId ?? ""}
            onChange={(e) => {
              setFachId(e.target.value || null);
              praesentationFachSetzen(id, e.target.value || null).catch((err) => fehlerMelden(err, { ort: "praesentation_fach" }));
            }}
          >
            <option value="">Ohne Fach</option>
            {faecher.map((f) => (
              <option key={f.id} value={f.id}>
                {f.name}
              </option>
            ))}
          </select>
          {/* PRÄ-05 */}
          <select
            className="txt-fach"
            aria-label="Design"
            value={design}
            onChange={(e) => {
              const d = e.target.value as Design;
              setDesign(d);
              aendern({ design: d });
              track("praesentation_design", { design: d });
            }}
          >
            {DESIGNS.map((d) => (
              <option key={d.wert} value={d.wert}>
                Design: {d.name}
              </option>
            ))}
          </select>
          <button
            type="button"
            className="knopf neben klein"
            aria-pressed={zeitplan}
            onClick={() => setZeitplan((z) => !z)}
          >
            <Icon name="uhr" groesse={16} />
            Zeitplan
          </button>
          <button
            type="button"
            className="knopf haupt klein"
            onClick={() => {
              setProbelauf(false);
              setPraesentieren(0);
              track("praesentation_gestartet", { folien: folien.length });
            }}
          >
            <Icon name="abspielen" groesse={16} />
            Präsentieren
          </button>
          <DreiPunkteMenue
            label="Exportieren und mehr"
            punkte={[
              {
                label: "Als PDF exportieren (Drucken)",
                onClick: () => {
                  track("praesentation_exportiert", { format: "pdf" });
                  window.print();
                },
              },
              { label: "In den Papierkorb", onClick: () => void entfernen(), gefahr: true },
            ]}
          />
        </div>
      </div>

      <div className="prae-koerper">
        {/* PRÄ-03: Miniaturen, ziehen zum Sortieren, Rechtsklick für Menü */}
        <aside className="prae-miniaturen" aria-label="Folien">
          <ol>
            {folien.map((f, i) => (
              <li
                key={f.id}
                draggable
                onDragStart={(e) => {
                  setZiehen(i);
                  e.dataTransfer.effectAllowed = "move";
                  e.dataTransfer.setData("text/plain", String(i));
                }}
                onDragOver={(e) => {
                  if (ziehen === null) return;
                  e.preventDefault();
                  setZiel(i);
                }}
                onDrop={(e) => {
                  e.preventDefault();
                  if (ziehen !== null) folienAendern(verschieben(folien, ziehen, i));
                  setZiehen(null);
                  setZiel(null);
                }}
                onDragEnd={() => {
                  setZiehen(null);
                  setZiel(null);
                }}
                className={`${f.id === aktiv.id ? "aktiv" : ""} ${ziel === i && ziehen !== i ? "ziel" : ""}`}
              >
                <span className="prae-nummer" aria-hidden>
                  {i + 1}
                </span>
                <button
                  type="button"
                  className="prae-miniatur"
                  aria-current={f.id === aktiv.id ? "true" : undefined}
                  onClick={() => setAktivId(f.id)}
                  onContextMenu={(e) => {
                    e.preventDefault();
                    setAktivId(f.id);
                    setKontext({ index: i, x: e.clientX, y: e.clientY });
                  }}
                >
                  {/* Name aus Nummer und Titel, die Vorschau ist nur zum Ansehen (WCAG 2.5.3) */}
                  <span className="sr-only">
                    Folie {i + 1}
                    {f.titel ? `: ${f.titel}` : ""}
                  </span>
                  <span aria-hidden>
                    <FolieAnsicht folie={f} design={design} />
                  </span>
                </button>
              </li>
            ))}
          </ol>
          <div className="prae-neu">
            <DreiPunkteMenue
              label="Neue Folie"
              knopfText="Neue Folie"
              punkte={LAYOUTS.map((l) => ({ label: `${l.name}: ${l.beschreibung}`, onClick: () => hinzufuegen(l.wert) }))}
            />
          </div>
        </aside>

        {/* PRÄ-04: aktive Folie groß bearbeiten */}
        <section className="prae-buehne" aria-label={`Folie ${aktivIndex + 1} bearbeiten`}>
          <FolieAnsicht
            key={aktiv.id}
            folie={aktiv}
            design={design}
            modus="bearbeiten"
            onAendern={folieAendern}
            onBildWaehlen={darfBilderEinfuegen ? () => setBildFuer(aktiv.id) : undefined}
          />
          <div className="prae-buehne-leiste">
            <label className="prae-layout">
              Layout
              <select
                className="txt-fach"
                value={aktiv.layout}
                onChange={(e) => folieAendern({ layout: e.target.value as Layout })}
              >
                {LAYOUTS.map((l) => (
                  <option key={l.wert} value={l.wert}>
                    {l.name}
                  </option>
                ))}
              </select>
            </label>
            <span className="prae-stand">
              Folie <span className="zahl">{aktivIndex + 1}</span> von <span className="zahl">{folien.length}</span>
            </span>
            <button type="button" className="knopf leise klein" onClick={() => folieDuplizieren(aktivIndex)}>
              <Icon name="kopieren" groesse={16} />
              Duplizieren
            </button>
            <button type="button" className="knopf gefahr klein" onClick={() => folieLoeschen(aktivIndex)} disabled={folien.length <= 1}>
              <Icon name="loeschen" groesse={16} />
              Löschen
            </button>
          </div>
        </section>
      </div>

      {kontext && (
        <div className="drei-punkte-menue tab-kontext" style={{ left: kontext.x, top: kontext.y }} role="menu" onClick={(e) => e.stopPropagation()}>
          <button type="button" role="menuitem" onClick={() => folieDuplizieren(kontext.index)}>
            Duplizieren
          </button>
          <button type="button" role="menuitem" className="gefahr" onClick={() => folieLoeschen(kontext.index)}>
            Löschen
          </button>
        </div>
      )}

      {bildFuer && (
        <BildAuswahl
          fachId={fachId}
          onSchliessen={() => setBildFuer(null)}
          onWahl={(b) => {
            folienAendern(folien.map((f) => (f.id === bildFuer ? { ...f, bild: b.id } : f)));
            setBildFuer(null);
          }}
        />
      )}

      {zeitplan && (
        <Zeitplan
          folien={folien}
          onAendern={folienAendern}
          onProbe={() => {
            setProbelauf(true);
            setPraesentieren(0);
            track("praesentation_probelauf", { folien: folien.length });
          }}
        />
      )}

      {praesentieren !== null && (
        <Vollbild
          folien={folien}
          design={design}
          start={praesentieren}
          probe={probelauf}
          onEnde={(letzte, zeiten) => {
            setPraesentieren(null);
            setAktivId(folien[letzte]?.id ?? aktiv.id);
            if (probelauf && zeiten) {
              // Gemessene Zeiten speichern; Folien ohne Messung behalten den alten Wert
              folienAendern(folien.map((f) => (zeiten[f.id] ? { ...f, probe: Math.max(1, Math.round(zeiten[f.id] / 1000)) } : f)));
              setZeitplan(true);
            }
            setProbelauf(false);
          }}
        />
      )}

      {/* PRÄ-07: nur für den Druck/PDF-Export sichtbar */}
      <div className="prae-druck" aria-hidden>
        {folien.map((f) => (
          <div key={f.id} className="prae-druck-folie">
            <FolieAnsicht folie={f} design={design} />
          </div>
        ))}
      </div>
    </div>
  );
}

/** PRÄ-06: Vollbild, Pfeiltasten/Klick = weiter, Esc = beenden. */
function Vollbild({
  folien,
  design,
  start,
  probe = false,
  onEnde,
}: {
  folien: Folie[];
  design: Design;
  start: number;
  /** Probelauf: Zeit pro Folie messen und beim Beenden zurückgeben (ms je Folien-ID) */
  probe?: boolean;
  onEnde: (letzte: number, zeiten?: Record<string, number>) => void;
}) {
  const [index, setIndex] = useState(start);
  const ref = useRef<HTMLDivElement>(null);
  const indexRef = useRef(start);
  const zeiten = useRef<Record<string, number>>({});
  const seit = useRef(0);
  /** Sekunden auf der aktuellen Folie, nur für die Anzeige im Probelauf */
  const [laufzeit, setLaufzeit] = useState(0);
  useEffect(() => {
    // Beim Folienwechsel die Zeit der vorigen Folie gutschreiben
    const nun = performance.now();
    if (seit.current) {
      const alt = folien[indexRef.current]?.id;
      if (alt) zeiten.current[alt] = (zeiten.current[alt] ?? 0) + (nun - seit.current);
    }
    seit.current = nun;
    indexRef.current = index;
  }, [index, folien]);
  useEffect(() => {
    if (!probe) return;
    const t = window.setInterval(() => setLaufzeit(seit.current ? (performance.now() - seit.current) / 1000 : 0), 250);
    return () => window.clearInterval(t);
  }, [probe]);

  const abschluss = useCallback(() => {
    const id = folien[indexRef.current]?.id;
    if (id && seit.current) zeiten.current[id] = (zeiten.current[id] ?? 0) + (performance.now() - seit.current);
    seit.current = 0;
    onEnde(indexRef.current, probe ? zeiten.current : undefined);
  }, [folien, onEnde, probe]);

  const beenden = useCallback(() => {
    if (document.fullscreenElement) void document.exitFullscreen().catch(() => undefined);
    abschluss();
  }, [abschluss]);

  useEffect(() => {
    const el = ref.current;
    el?.requestFullscreen?.().catch(() => undefined);
    el?.focus();
    const weg = () => {
      if (!document.fullscreenElement) abschluss();
    };
    document.addEventListener("fullscreenchange", weg);
    return () => document.removeEventListener("fullscreenchange", weg);
  }, [abschluss]);

  function taste(e: React.KeyboardEvent) {
    if (["ArrowRight", "ArrowDown", "PageDown", " ", "Enter"].includes(e.key)) {
      e.preventDefault();
      setIndex((i) => Math.min(folien.length - 1, i + 1));
    } else if (["ArrowLeft", "ArrowUp", "PageUp", "Backspace"].includes(e.key)) {
      e.preventDefault();
      setIndex((i) => Math.max(0, i - 1));
    } else if (e.key === "Escape") {
      e.preventDefault();
      beenden();
    } else if (e.key === "Home") setIndex(0);
    else if (e.key === "End") setIndex(folien.length - 1);
  }

  return (
    <div
      ref={ref}
      className="prae-vollbild"
      data-theme="nacht"
      data-design={design}
      tabIndex={-1}
      role="dialog"
      aria-label="Präsentationsmodus"
      onKeyDown={taste}
      onClick={() => setIndex((i) => Math.min(folien.length - 1, i + 1))}
    >
      <div className="prae-vollbild-folie">
        <FolieAnsicht folie={folien[index]} design={design} />
      </div>
      <div className="prae-vollbild-info" onClick={(e) => e.stopPropagation()}>
        <span>
          {index + 1} von {folien.length}
        </span>
        {probe && (
          <span className={`prae-probe-uhr${folien[index]?.ziel && laufzeit > (folien[index].ziel ?? 0) * ZU_LANG ? " zu-lang" : ""}`}>
            Probelauf <span className="zahl">{zeitText(Math.floor(laufzeit))}</span>
            {folien[index]?.ziel ? (
              <>
                {" "}
                von <span className="zahl">{zeitText(folien[index].ziel)}</span>
              </>
            ) : null}
          </span>
        )}
        <button type="button" className="knopf leise klein" onClick={beenden}>
          Beenden (Esc)
        </button>
      </div>
    </div>
  );
}

/**
 * Zeitplan (Aufgabe 14): Ziel- und Probezeit pro Folie, zu lange Folien markiert, Reihenfolge per Pfeil.
 * Die Summe der Probe füllt eine Goldlinie bis zur Summe der Ziele.
 */
function Zeitplan({ folien, onAendern, onProbe }: { folien: Folie[]; onAendern: (f: Folie[]) => void; onProbe: () => void }) {
  const stand = probeStand(folien);
  const setzen = (id: string, teil: Partial<Folie>) => onAendern(folien.map((f) => (f.id === id ? { ...f, ...teil } : f)));
  const ueber = stand.ziel > 0 && stand.probe > stand.ziel;
  return (
    <section className="prae-zeitplan" aria-labelledby="prae-zeitplan-titel">
      <div className="prae-zeitplan-kopf">
        <div>
          <h2 id="prae-zeitplan-titel" className="abschnitt-titel">
            Zeitplan
          </h2>
          <p className={`prae-zeitplan-summe${ueber ? " zu-lang" : ""}`}>
            {stand.gemessen ? (
              <>
                Probe <span className="zahl">{zeitText(stand.probe)}</span>
                {stand.ziel ? (
                  <>
                    {" "}
                    von <span className="zahl">{zeitText(stand.ziel)}</span> Minuten
                  </>
                ) : null}
                {stand.zuLang.length ? `, ${stand.zuLang.length === 1 ? "eine Folie ist" : `${stand.zuLang.length} Folien sind`} zu lang` : ""}
              </>
            ) : stand.ziel ? (
              <>
                Geplant <span className="zahl">{zeitText(stand.ziel)}</span> Minuten. Starte einen Probelauf und sprich frei, die Zeit läuft pro Folie mit.
              </>
            ) : (
              "Trag pro Folie ein, wie lange du sprechen willst, dann starte einen Probelauf."
            )}
          </p>
        </div>
        <button type="button" className="knopf neben klein" onClick={onProbe}>
          <Icon name="abspielen" groesse={16} />
          {stand.gemessen ? "Noch ein Probelauf" : "Probelauf starten"}
        </button>
      </div>
      {stand.ziel > 0 && stand.gemessen && <GoldLinie wert={stand.probe / stand.ziel} label={`Probe ${zeitText(stand.probe)} von ${zeitText(stand.ziel)}`} />}
      <table className="prae-zeitplan-tabelle">
        <thead>
          <tr>
            <th scope="col">Folie</th>
            <th scope="col">Ziel</th>
            <th scope="col">Probe</th>
            <th scope="col">
              <span className="sr-only">Reihenfolge</span>
            </th>
          </tr>
        </thead>
        <tbody>
          {folien.map((f, i) => {
            const zuLang = stand.zuLang.includes(f.id);
            return (
              <tr key={f.id} className={zuLang ? "zu-lang" : undefined}>
                <th scope="row">
                  <span className="zahl prae-zeitplan-nr">{i + 1}</span> {f.titel || "Ohne Titel"}
                </th>
                <td>
                  <ZielFeld wert={f.ziel ?? null} titel={f.titel || `Folie ${i + 1}`} onWert={(ziel) => setzen(f.id, { ziel })} />
                </td>
                <td className="prae-zeitplan-probe">
                  {f.probe ? <span className="zahl">{zeitText(f.probe)}</span> : "noch nicht"}
                  {zuLang && <span className="prae-zu-lang">zu lang</span>}
                </td>
                <td className="prae-zeitplan-pfeile">
                  <button type="button" className="knopf leise klein nur-symbol" aria-label={`${f.titel || `Folie ${i + 1}`} nach oben`} disabled={i === 0} onClick={() => onAendern(verschieben(folien, i, i - 1))}>
                    <Icon name="hoch" groesse={16} />
                  </button>
                  <button type="button" className="knopf leise klein nur-symbol" aria-label={`${f.titel || `Folie ${i + 1}`} nach unten`} disabled={i === folien.length - 1} onClick={() => onAendern(verschieben(folien, i, i + 1))}>
                    <Icon name="runter" groesse={16} />
                  </button>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </section>
  );
}

/** Ziel als „m:ss“ eingeben; übernommen beim Verlassen oder mit Enter */
function ZielFeld({ wert, titel, onWert }: { wert: number | null; titel: string; onWert: (sek: number | null) => void }) {
  const [text, setText] = useState(wert ? zeitText(wert) : "");
  const uebernehmen = () => {
    const neu = zeitLesen(text);
    if (neu !== wert) onWert(neu);
    setText(neu ? zeitText(neu) : "");
  };
  return (
    <input
      className="prae-ziel-feld zahl"
      inputMode="numeric"
      placeholder="2:30"
      aria-label={`Ziel für ${titel} in Minuten und Sekunden`}
      value={text}
      onChange={(e) => setText(e.target.value)}
      onBlur={uebernehmen}
      onKeyDown={(e) => {
        if (e.key === "Enter") uebernehmen();
      }}
    />
  );
}
