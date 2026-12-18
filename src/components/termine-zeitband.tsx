"use client";

import { spurenVerteilen } from "@/lib/spuren";
import { fachFarbe } from "@/lib/fach-farben";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useOptimistic, useRef, useState, useTransition, type CSSProperties, type PointerEvent as ReactPointerEvent } from "react";
import { Icon } from "@/components/nav-icon";
import { fuenfWerktage, bandOben, jetztImBand, zeitSpanne, ZEITBAND, ohneVorlesungenNach, pruefungsHinweis, fehltageWarnung, kartenLink, gezogenerStart } from "@/lib/termine-zeitband";
import type { Ereignis } from "@/lib/hub-buehne";
import { useAufgabenDetail } from "@/lib/use-aufgaben-detail";
import type { Tables } from "@/lib/supabase/types";
import { verschobeneZeit, type StatusAusnahme } from "@/lib/termin-status";
import { TerminStatusMarken, istAusfall } from "@/components/termin-status-marken";
import { terminStatusOeffnen } from "@/components/termin-status-dialog";
import { AnwesenheitKnoepfe, AnwesenheitOffenMarke, fragtAnwesenheit } from "@/components/anwesenheit-knoepfe";
import { anwesenheitStand, fachAnwesenheit, type ErfassungMitEintrag } from "@/lib/anwesenheit";
import { FachFenster } from "@/components/fach-fenster";
import { berlinDatum } from "@/lib/zeit";
import { meldung } from "@/components/meldung";
import { terminVerschieben } from "@/app/stundenplan/actions";
import { neuestePdf, type NeuestePdf } from "@/app/fach/actions";
import { PlanBlockPanel } from "@/components/hub/plan-block-panel";
import { bloeckeAlsEreignisse } from "@/lib/tagesplan-bloecke";
import { planBlockWiederherstellen } from "@/app/plan/actions";
import { ERLEDIGT } from "@/lib/freude";
import { fehlerMelden } from "@/lib/analytics";

const ART: Record<Ereignis["art"], string> = {
  stunde: "Veranstaltung",
  frist: "Frist",
  pruefung: "Prüfung",
  plan: "Plan-Block",
};
const STUNDEN = [8, 10, 12, 14, 16, 18, 20];
/** Ab so vielen Pixeln wird aus einem Klick ein Ziehen */
const ZIEH_SCHWELLE = 4;
const uhrVon = (stunden: number) => {
  const min = Math.round(stunden * 60);
  return `${String(Math.floor(min / 60)).padStart(2, "0")}:${String(min % 60).padStart(2, "0")}`;
};

/**
 * Termine „Woche als Zeitband“ (Aufgabe 14): Montag bis Freitag, 8 bis 20 Uhr, goldene Jetzt-Linie heute.
 * Ein Klick auf einen Termin öffnet rechts das Seitenpanel mit Art, Zeit, Ort, „Dazu“ und genau einer Aktion.
 */
export function TermineZeitband({
  stundenplan,
  deadlines,
  pruefungen,
  todos,
  faecher,
  serverJetzt,
  ausnahmen = [],
  anwesenheit = [],
  anwesenheitAb,
  vorlesungEnde,
  pruefungEnde,
  ortZusatz,
  planBloecke = [],
}: {
  stundenplan: Tables<"stundenplan_eintrag">[];
  deadlines: Tables<"deadline">[];
  pruefungen: Tables<"pruefung">[];
  todos: Tables<"todo">[];
  faecher: Tables<"fach">[];
  serverJetzt: string;
  /** Einzeltage mit abweichendem Ort oder Besonderheit (FEA-130) */
  ausnahmen?: StatusAusnahme[];
  /** FEA-163: erfasste Anwesenheit und Zählbeginn */
  anwesenheit?: ErfassungMitEintrag[];
  anwesenheitAb?: string;
  /** Semestergrenzen (JJJJ-MM-TT): danach Prüfungsphase ohne Vorlesungen */
  vorlesungEnde?: string | null;
  pruefungEnde?: string | null;
  /** Hochschule und Ort für die Kartensuche nach dem Raum */
  ortZusatz?: string | null;
  /** FEA-139: eigene Plan-Blöcke, öffnen das Block-Panel statt des Seitenpanels */
  planBloecke?: Tables<"plan_block">[];
}) {
  const router = useRouter();
  const [jetzt, setJetzt] = useState(() => new Date(serverJetzt));
  useEffect(() => {
    const t = window.setInterval(() => setJetzt(new Date()), 60_000);
    return () => window.clearInterval(t);
  }, []);
  const fach = (id: string | null) => faecher.find((f) => f.id === id) ?? null;
  // Vorläufige Uhrzeiten nach dem Verschieben, bis die Seite neu geladen ist
  const [wirksameAusnahmen, vorlaeufigSetzen] = useOptimistic(ausnahmen, (alt: StatusAusnahme[], neu: StatusAusnahme) => {
    const bisher = alt.find((a) => a.eintrag_id === neu.eintrag_id && a.datum === neu.datum);
    return [...alt.filter((a) => a !== bisher), { ...neu, ort: bisher?.ort ?? null, besonderheit: bisher?.besonderheit ?? null }];
  });
  const [verschiebtGerade, verschiebenStarten] = useTransition();
  const alleTage = fuenfWerktage(
    {
      stundenplan,
      ausnahmen: wirksameAusnahmen,
      deadlines,
      pruefungen,
      todos,
      fachName: (id) => fach(id)?.name ?? null,
    },
    jetzt,
  );
  // Plan-Blöcke lokal, bis die Seite neu geladen ist (Speichern und Entfernen im Panel)
  const [bloecke, setBloecke] = useState(planBloecke);
  const [bloeckeServer, setBloeckeServer] = useState(planBloecke);
  if (planBloecke !== bloeckeServer) {
    setBloeckeServer(planBloecke);
    setBloecke(planBloecke);
  }
  const [planPanel, setPlanPanel] = useState<Tables<"plan_block"> | null>(null);
  // Entfernter Block: 7 s Rückgängig, wie im Hub
  const [entferntRueck, setEntferntRueck] = useState<Tables<"plan_block"> | null>(null);
  const entferntUhr = useRef(0);
  useEffect(() => () => window.clearTimeout(entferntUhr.current), []);
  const blockEntfernt = (alt: Tables<"plan_block">) => {
    setBloecke((b) => b.filter((x) => x.id !== alt.id));
    setEntferntRueck(alt);
    window.clearTimeout(entferntUhr.current);
    entferntUhr.current = window.setTimeout(() => setEntferntRueck(null), ERLEDIGT.rueckgaengig);
  };
  const entfernenZurueck = async () => {
    const alt = entferntRueck;
    if (!alt) return;
    window.clearTimeout(entferntUhr.current);
    try {
      const r = await planBlockWiederherstellen(alt);
      if (!r.ok) throw new Error(r.fehler);
      setBloecke((b) => [...b, r.daten]);
      setEntferntRueck(null);
      router.refresh();
    } catch (err) {
      fehlerMelden(err, { ort: "zeitband_plan_wiederherstellen" });
      meldung("Der Block ließ sich nicht wiederherstellen.", "fehler", () => entfernenZurueck());
    }
  };
  const tage = ohneVorlesungenNach(alleTage, vorlesungEnde).map((t) => {
    const eigene = bloeckeAlsEreignisse(bloecke, t.datum);
    return eigene.length ? { ...t, ereignisse: [...t.ereignisse, ...eigene].sort((a, b) => a.von - b.von) } : t;
  });
  const hinweis = pruefungsHinweis(
    tage.map((t) => t.datum),
    vorlesungEnde,
    pruefungEnde,
  );
  const alle = tage.flatMap((t) => t.ereignisse.map((e) => ({ ...e, datum: t.datum })));
  const stunde = (() => {
    const [h, m] = new Intl.DateTimeFormat("de-DE", {
      hour: "2-digit",
      minute: "2-digit",
      hour12: false,
      timeZone: "Europe/Berlin",
    })
      .format(jetzt)
      .split(":")
      .map(Number);
    return h + m / 60;
  })();
  // Ohne Auswahl volle Breite für die Woche; das Panel erscheint erst mit einem Klick auf einen Termin
  const [wahlId, setWahlId] = useState<string | null>(null);
  const wahl = alle.find((e) => `${e.art}-${e.id}-${e.datum}` === wahlId) ?? null;
  const panelSichtbar = wahl !== null;
  const jetztLage = jetztImBand(stunde);
  const { oeffne } = useAufgabenDetail();
  /** Stand der Anwesenheit, wenn der Termin danach fragt, sonst null */
  const anwesenheitFuer = (e: Ereignis, datum: string) => {
    if (e.art !== "stunde") return null;
    // Verschobene Termine: gefragt wird nach dem neuen Ende, gespeichert unter dem Datum der Reihe
    if (!fragtAnwesenheit(datum, uhrVon(e.bis), istAusfall(e.status), anwesenheitAb, jetzt)) return null;
    return anwesenheitStand(e.id, e.ursprung ?? datum, anwesenheit);
  };
  const wahlAnwesenheit = wahl ? anwesenheitFuer(wahl, wahl.datum) : null;
  const zaehlAb = anwesenheitAb ?? berlinDatum(jetzt);
  const wahlFach = wahl?.art === "stunde" ? fach(wahl.fachId) : null;
  const fachEintraege = (id: string) => stundenplan.filter((s) => s.fach_id === id);
  /** Zahlen für „5 von 7 da, 2 gefehlt“ direkt am Termin (FEA-163) */
  const wahlZahlen = wahlFach ? fachAnwesenheit(fachEintraege(wahlFach.id), ausnahmen, anwesenheit, zaehlAb, jetzt) : null;
  const wahlReihe = wahl?.art === "stunde" ? (stundenplan.find((s) => s.id === wahl.id) ?? null) : null;
  const warnung = wahlFach ? fehltageWarnung(wahlFach) : null;
  /** Datum des Termins in der Reihe (bei auf einen anderen Tag verschobenen Terminen nicht der gezeigte Tag) */
  const wahlUrsprung = wahl ? (wahl.ursprung ?? wahl.datum) : "";

  // Neueste PDF des Fachs: einmal je Fach laden und merken
  const [unterlagen, setUnterlagen] = useState<Record<string, NeuestePdf>>({});
  const wahlFachId = wahlFach?.id ?? null;
  const unterlagenGeladen = wahlFachId !== null && wahlFachId in unterlagen;
  useEffect(() => {
    if (wahlFachId === null || unterlagenGeladen) return;
    let aktiv = true;
    neuestePdf(wahlFachId)
      .catch(() => "fehler" as const)
      .then((u) => {
        if (aktiv) setUnterlagen((alt) => ({ ...alt, [wahlFachId]: u }));
      });
    return () => {
      aktiv = false;
    };
  }, [wahlFachId, unterlagenGeladen]);
  const wahlUnterlagen = wahlFachId ? unterlagen[wahlFachId] : undefined;

  /**
   * Verschiebt einen einzelnen Termin (`datum`: Tag in der Reihe) auf `start` am Tag `ziel`.
   * `start: null` nimmt die Verschiebung zurück.
   */
  const verschieben = (eintragId: string, datum: string, start: string | null, ziel?: string) => {
    const reihe = stundenplan.find((s) => s.id === eintragId);
    if (!reihe) return;
    const zeit = start === null ? null : verschobeneZeit(reihe.start_zeit, reihe.end_zeit, start);
    if (start !== null && !zeit) {
      meldung("Diese Uhrzeit geht nicht, der Termin würde über Mitternacht reichen.");
      return;
    }
    // Bis die Seite neu geladen ist, steht der Termin schon an der neuen Stelle
    verschiebenStarten(async () => {
      vorlaeufigSetzen({
        eintrag_id: eintragId,
        datum,
        ort: null,
        besonderheit: null,
        start_zeit: zeit?.start ?? null,
        end_zeit: zeit?.ende ?? null,
        datum_neu: zeit && ziel && ziel !== datum ? ziel : null,
      });
      const ergebnis = await terminVerschieben({ eintragId, datum, start, ...(ziel ? { zielDatum: ziel } : {}) });
      if (!ergebnis.ok) meldung(ergebnis.fehler);
      router.refresh();
    });
  };

  // Ziehen mit Maus oder Stift, auch auf einen anderen Tag (auf Touch bleibt die Seite scrollbar)
  const zug = useRef<{
    schluessel: string;
    x: number;
    y: number;
    hoehe: number;
    /** linke Kante jeder Tagesspalte und die der eigenen */
    spalten: { links: number; rechts: number }[];
    eigene: number;
    bewegt: boolean;
  } | null>(null);
  const klickSperre = useRef(false);
  const [ziehen, setZiehen] = useState<{
    schluessel: string;
    dx: number;
    dy: number;
    hoehe: number;
    tag: number;
  } | null>(null);
  /** Index der Tagesspalte unter dem Zeiger, außerhalb die nächstgelegene */
  const spalteUnter = (x: number, spalten: { links: number; rechts: number }[]) => {
    let beste = 0;
    spalten.forEach((s, i) => {
      const mitte = (s.links + s.rechts) / 2;
      if (Math.abs(x - mitte) < Math.abs(x - (spalten[beste].links + spalten[beste].rechts) / 2)) beste = i;
    });
    return beste;
  };
  const ziehStart = (ev: ReactPointerEvent<HTMLButtonElement>, schluessel: string) => {
    if (ev.pointerType === "touch" || ev.button !== 0) return;
    const spalte = ev.currentTarget.parentElement;
    const band = spalte?.closest(".tz-band");
    if (!spalte || !band) return;
    const alleSpalten = [...band.querySelectorAll(".tz-spalte")];
    const spalten = alleSpalten.map((s) => {
      const r = s.getBoundingClientRect();
      return { links: r.left, rechts: r.right };
    });
    zug.current = {
      schluessel,
      x: ev.clientX,
      y: ev.clientY,
      hoehe: spalte.getBoundingClientRect().height,
      spalten,
      eigene: alleSpalten.indexOf(spalte),
      bewegt: false,
    };
  };
  const ziehBewegung = (ev: ReactPointerEvent<HTMLButtonElement>) => {
    const z = zug.current;
    if (!z) return;
    const dx = ev.clientX - z.x;
    const dy = ev.clientY - z.y;
    if (!z.bewegt && Math.hypot(dx, dy) < ZIEH_SCHWELLE) return;
    if (!z.bewegt) {
      z.bewegt = true;
      ev.currentTarget.setPointerCapture(ev.pointerId);
    }
    const tag = spalteUnter(ev.clientX, z.spalten);
    setZiehen({ schluessel: z.schluessel, dx: z.spalten[tag].links - z.spalten[z.eigene].links, dy, hoehe: z.hoehe, tag });
  };
  const ziehEnde = (ev: ReactPointerEvent<HTMLButtonElement>, e: Ereignis, datum: string) => {
    const z = zug.current;
    zug.current = null;
    setZiehen(null);
    if (!z?.bewegt) return;
    klickSperre.current = true;
    const neu = gezogenerStart(e.von, ((ev.clientY - z.y) / z.hoehe) * (ZEITBAND.bis - ZEITBAND.von));
    const zielTag = tage[spalteUnter(ev.clientX, z.spalten)]?.datum ?? datum;
    if (neu === uhrVon(e.von) && zielTag === datum) return;
    const ursprung = e.ursprung ?? datum;
    // Offenes Panel folgt dem Termin auf den neuen Tag
    if (wahlId === z.schluessel) setWahlId(`${e.art}-${e.id}-${zielTag}`);
    verschieben(e.id, ursprung, neu, zielTag);
  };
  const ziehAbbruch = () => {
    zug.current = null;
    setZiehen(null);
  };

  const [fachOffen, setFachOffen] = useState<{
    id: string;
    jetzt: Date;
  } | null>(null);
  const offenesFach = fachOffen ? fach(fachOffen.id) : null;

  const tagName = (datum: string) =>
    new Intl.DateTimeFormat("de-DE", {
      weekday: "long",
      day: "numeric",
      month: "long",
      timeZone: "UTC",
    }).format(new Date(`${datum}T12:00:00Z`));

  return (
    <>
      {hinweis && (
        <p className="tz-hinweis">
          <Icon name="info" groesse={16} />
          {hinweis}
        </p>
      )}
      {entferntRueck && (
        <p className="tz-hinweis" role="status">
          {entferntRueck.titel} entfernt.
          <button type="button" className="pe-link" onClick={() => void entfernenZurueck()}>
            Rückgängig
          </button>
        </p>
      )}
      <div className={`tz${panelSichtbar ? "" : " tz-ohne-panel"}`}>
        <div className="tz-band" role="group" aria-label="Woche als Zeitband, 8 bis 20 Uhr">
          <div className="tz-stunden" aria-hidden="true">
            {STUNDEN.map((h) => (
              <span
                key={h}
                className="zahl"
                style={
                  {
                    "--lage": (h - ZEITBAND.von) / (ZEITBAND.bis - ZEITBAND.von),
                  } as CSSProperties
                }
              >
                {String(h).padStart(2, "0")}
              </span>
            ))}
          </div>
          {tage.map((t) => (
            <section key={t.datum} className={`tz-tag${t.heute ? " heute" : ""}`} aria-label={tagName(t.datum)}>
              <h3 className="tz-tag-kopf">
                <span>{t.heute ? "Heute" : t.kurz}</span> <span className="zahl">{t.zahl}</span>
              </h3>
              <div className="tz-spalte">
                {(() => {
                  // Überschneidungen nebeneinander statt übereinander (Befund 11.12.: Chemie und Geochemie am Mittwoch)
                  const spuren = spurenVerteilen(t.ereignisse.map((e) => ({ e, start: e.von, ende: e.art === "frist" ? e.von + 0.5 : e.bis })));
                  return [...spuren.entries()].map(([{ e }, sp]) => ({ e, sp }));
                })().map(({ e, sp }) => {
                  const { oben, hoehe } = bandOben(e.von, e.bis);
                  const schluessel = `${e.art}-${e.id}-${t.datum}`;
                  const ziehbar = e.art === "stunde" && !istAusfall(e.status);
                  const gezogen = ziehen?.schluessel === schluessel ? ziehen : null;
                  const vorschau = gezogen ? gezogenerStart(e.von, (gezogen.dy / gezogen.hoehe) * (ZEITBAND.bis - ZEITBAND.von)) : null;
                  return (
                    <button
                      key={schluessel}
                      type="button"
                      className={`tz-termin ${e.art}${istAusfall(e.status) ? " ausfall" : ""}${e.verschoben ? " verschoben" : ""}${gezogen ? " zieht" : ""}`}
                      aria-pressed={schluessel === wahlId}
                      style={
                        {
                          top: `${oben}%`,
                          height: `${hoehe}%`,
                          "--spur": sp.spur,
                          "--spuren": sp.spuren,
                          "--c": istAusfall(e.status) ? "var(--text-3)" : (fachFarbe(fach(e.fachId)?.farbe) ?? "var(--text-3)"),
                          ...(gezogen ? { transform: `translate(${gezogen.dx}px, ${gezogen.dy}px)` } : {}),
                        } as CSSProperties
                      }
                      onPointerDown={ziehbar ? (ev) => ziehStart(ev, schluessel) : undefined}
                      onPointerMove={ziehbar ? ziehBewegung : undefined}
                      onPointerUp={ziehbar ? (ev) => ziehEnde(ev, e, t.datum) : undefined}
                      onPointerCancel={ziehbar ? ziehAbbruch : undefined}
                      // Erneuter Klick auf den offenen Termin schließt das Panel; nach dem Ziehen kein Klick
                      onClick={() => {
                        if (klickSperre.current) {
                          klickSperre.current = false;
                          return;
                        }
                        if (e.art === "plan") {
                          setPlanPanel(bloecke.find((b) => b.id === e.id) ?? null);
                          return;
                        }
                        setWahlId(schluessel === wahlId ? null : schluessel);
                      }}
                    >
                      {e.art === "frist" ? (
                        <span className="tz-termin-titel">
                          <span className="zahl">{e.uhr}</span> {e.titel}
                        </span>
                      ) : (
                        <>
                          <span className={`tz-termin-titel${istAusfall(e.status) ? " termin-ausfall" : ""}`}>{e.titel}</span>
                          <span className="tz-termin-zeit">
                            {vorschau ? (
                              <>
                                {gezogen && gezogen.tag !== tage.indexOf(t) && `${tage[gezogen.tag]?.kurz} `}
                                <span className="zahl">{vorschau}</span> Uhr
                              </>
                            ) : (
                              <Spanne von={e.von} bis={e.bis} />
                            )}
                            {e.art === "stunde" && e.ort && <>, {e.ort}</>}
                            {e.verschoben && <span className="sr-only">, verschoben</span>}
                          </span>
                          <TerminStatusMarken status={e.status} eigeneZeile />
                          {anwesenheitFuer(e, t.datum) === "offen" && <AnwesenheitOffenMarke />}
                        </>
                      )}
                    </button>
                  );
                })}
                {t.heute && jetztLage !== null && (
                  <div className="tz-jetzt" style={{ "--lage": jetztLage } as CSSProperties} role="img" aria-label="jetzt">
                    <i />
                  </div>
                )}
              </div>
            </section>
          ))}
        </div>

        {wahl && (
          <aside className="tz-panel" aria-live="polite" aria-label="Ausgewählter Termin">
            <div key={wahlId} className="tz-panel-inhalt">
              <div className="tz-panel-kopf">
                <p className="tz-panel-art">{ART[wahl.art]}</p>
                <button type="button" className="knopf leise klein nur-symbol" aria-label="Details schließen" onClick={() => setWahlId(null)}>
                  <Icon name="schliessen" groesse={16} />
                </button>
              </div>
              <h3 className="tz-panel-titel">
                <span className={istAusfall(wahl.status) ? "termin-ausfall" : undefined}>{wahl.titel}</span>
                <TerminStatusMarken status={wahl.status} />
              </h3>
              <p className="tz-panel-zeit">
                {tagName(wahl.datum)},{" "}
                {wahl.art === "frist" ? (
                  <>
                    <span className="zahl">{wahl.uhr}</span> Uhr
                  </>
                ) : (
                  <Spanne von={wahl.von} bis={wahl.bis} />
                )}
              </p>
              {wahl.verschoben && wahlReihe && (
                <div className="tz-panel-verschoben">
                  <p>
                    {wahl.ursprung ? `Verschoben von ${tagName(wahl.ursprung)}` : "Nur an diesem Tag verschoben"}, sonst <span className="zahl">{wahlReihe.start_zeit.slice(0, 5)}</span> bis{" "}
                    <span className="zahl">{wahlReihe.end_zeit.slice(0, 5)}</span>
                  </p>
                  <button type="button" className="knopf leise klein" disabled={verschiebtGerade} onClick={() => verschieben(wahl.id, wahlUrsprung, null)}>
                    <Icon name="rueckgaengig" groesse={16} />
                    Zurücksetzen
                  </button>
                </div>
              )}
              {wahl.art === "stunde" && wahl.status?.ort === "ONLINE" ? (
                <p className="tz-panel-ort">Online{wahl.ort ? `, ${wahl.ort}` : ""}</p>
              ) : wahl.art === "stunde" && wahl.ort ? (
                <a className="tz-panel-ort tz-panel-karte" href={kartenLink(wahl.ort, ortZusatz)} target="_blank" rel="noopener noreferrer">
                  {wahl.ort}
                  <Icon name="extern" groesse={14} />
                  <span className="sr-only"> (Karte öffnet in neuem Tab)</span>
                </a>
              ) : (
                wahl.ort && <p className="tz-panel-ort">{wahl.ort}</p>
              )}
              {warnung && (
                <p className="tz-warnung" role="note">
                  <Icon name="warnung" groesse={16} />
                  {warnung}
                </p>
              )}
              <dl className="tz-panel-dazu">
                <dt>Dazu</dt>
                {wahlFach ? <dd>{dazu(wahl, wahlFach.name)}</dd> : <dd>{dazu(wahl, fach(wahl.fachId)?.name ?? null)}</dd>}
                {wahlZahlen && wahlZahlen.gesamt > 0 && (
                  <>
                    <dt>Anwesenheit</dt>
                    <dd>
                      <span className="zahl">{wahlZahlen.da}</span> von <span className="zahl">{wahlZahlen.gesamt}</span> da, <span className="zahl">{wahlZahlen.verpasst.length}</span> gefehlt
                      {wahlZahlen.offen.length > 0 && (
                        <>
                          , <span className="zahl">{wahlZahlen.offen.length}</span> offen
                        </>
                      )}
                    </dd>
                  </>
                )}
                {wahlFach && (
                  <>
                    <dt>Neueste PDF</dt>
                    <dd>
                      {wahlUnterlagen === undefined ? (
                        <span className="tz-panel-leise">Wird geladen</span>
                      ) : wahlUnterlagen === "fehler" ? (
                        <span className="tz-panel-leise">Konnte nicht geladen werden.</span>
                      ) : wahlUnterlagen === null ? (
                        <span className="tz-panel-leise">Noch keine PDF in diesem Fach.</span>
                      ) : (
                        <Link className="tz-unterlage" href={`/pdf-reader/${wahlUnterlagen.id}`}>
                          <Icon name="pdf" groesse={16} />
                          <span>{wahlUnterlagen.name}</span>
                        </Link>
                      )}
                    </dd>
                  </>
                )}
              </dl>
              {wahl.art === "stunde" ? (
                <div className="tz-panel-knoepfe">
                  {/* FEA-163: nur in den Notizen-Hub, gefiltert auf das Fach; eine Notiz legt man dort selbst an */}
                  <Link className="knopf neben" href={wahl.fachId ? `/notizen?fachId=${encodeURIComponent(wahl.fachId)}` : "/notizen"}>
                    <Icon name="notizen" groesse={16} />
                    Notizen
                  </Link>
                  {wahlFach && (
                    <button type="button" className="knopf leise" aria-haspopup="dialog" onClick={() => setFachOffen({ id: wahlFach.id, jetzt })}>
                      Fach öffnen
                    </button>
                  )}
                  <button
                    type="button"
                    className="knopf leise"
                    onClick={() =>
                      terminStatusOeffnen({
                        eintragId: wahl.id,
                        datum: wahlUrsprung,
                      })
                    }
                  >
                    Status ändern
                  </button>
                </div>
              ) : null}
              {wahl.art === "stunde" && wahlAnwesenheit && (
                <div className="anwesenheit-abfrage">
                  <p>Warst du da?</p>
                  <AnwesenheitKnoepfe
                    eintragId={wahl.id}
                    datum={wahlUrsprung}
                    stand={wahlAnwesenheit}
                    beschriftung={`Anwesenheit am ${tagName(wahl.datum)}`}
                    quelle="kalender"
                    onGeaendert={(stand, fehltage) => {
                      if (stand !== "gefehlt" || !wahlFach) return;
                      const w = fehltageWarnung({
                        ...wahlFach,
                        fehltage_genutzt: fehltage,
                      });
                      if (w) meldung(w, "hinweis");
                    }}
                  />
                </div>
              )}
              {wahl.art !== "stunde" && (
                <button type="button" className="knopf neben" onClick={() => oeffne(wahl.art === "frist" ? "deadline" : "pruefung", wahl.id)}>
                  {wahl.art === "frist" ? "Abgabe öffnen" : "Prüfung öffnen"}
                </button>
              )}
            </div>
          </aside>
        )}

        {fachOffen && offenesFach && (
          <FachFenster
            fach={offenesFach}
            eintraege={fachEintraege(offenesFach.id)}
            ausnahmen={ausnahmen}
            erfasst={anwesenheit}
            von={anwesenheitAb ?? berlinDatum(fachOffen.jetzt)}
            jetzt={fachOffen.jetzt}
            schliessen={() => setFachOffen(null)}
          />
        )}
        {planPanel && (
          <PlanBlockPanel
            key={planPanel.id}
            block={planPanel}
            jetzt={jetzt}
            schliessen={() => setPlanPanel(null)}
            gespeichert={(neu) => setBloecke((alt) => alt.map((b) => (b.id === neu.id ? neu : b)))}
            entfernt={blockEntfernt}
          />
        )}
      </div>
    </>
  );
}

/** „10:00 bis 11:30“, Mono nur für die Zeiten */
function Spanne({ von, bis }: { von: number; bis: number }) {
  const [a, b] = zeitSpanne(von, bis).split(" bis ");
  return (
    <>
      <span className="zahl">{a}</span> bis <span className="zahl">{b}</span>
    </>
  );
}

/** Ein Satz, was zu diesem Termin gehört */
function dazu(e: Ereignis, fachName: string | null): string {
  if (e.art === "stunde") return fachName ? `Fach ${fachName}. Notizen und Mitschriften landen dort.` : "Kein Fach verknüpft.";
  if (e.art === "pruefung") return fachName ? `Prüfung in ${fachName}. Lernstand und Karten findest du im Lernraum.` : "Prüfung ohne Fach.";
  return e.ort ? `${e.ort}.` : fachName ? `Abgabe in ${fachName}.` : "Abgabe ohne Fach.";
}
