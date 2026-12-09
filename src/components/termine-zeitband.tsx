"use client";

import { fachFarbe } from "@/lib/fach-farben";
import Link from "next/link";
import { useEffect, useState, type CSSProperties } from "react";
import { Icon } from "@/components/nav-icon";
import { fuenfWerktage, bandOben, jetztImBand, zeitSpanne, ZEITBAND } from "@/lib/termine-zeitband";
import type { Ereignis } from "@/lib/hub-buehne";
import { useAufgabenDetail } from "@/lib/use-aufgaben-detail";
import type { Tables } from "@/lib/supabase/types";
import type { StatusAusnahme } from "@/lib/termin-status";
import { TerminStatusMarken, istAusfall } from "@/components/termin-status-marken";
import { terminStatusOeffnen } from "@/components/termin-status-dialog";
import { AnwesenheitKnoepfe, AnwesenheitOffenMarke, fragtAnwesenheit } from "@/components/anwesenheit-knoepfe";
import { anwesenheitStand, fachAnwesenheit, type ErfassungMitEintrag } from "@/lib/anwesenheit";
import { FachFenster } from "@/components/fach-fenster";
import { berlinDatum } from "@/lib/zeit";

const ART: Record<Ereignis["art"], string> = { stunde: "Veranstaltung", frist: "Frist", pruefung: "Prüfung" };
const STUNDEN = [8, 10, 12, 14, 16, 18, 20];

/**
 * Termine „Woche als Zeitband“ (Aufgabe 14): fünf Werktage, 8 bis 20 Uhr, goldene Jetzt-Linie heute.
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
}) {
  const [jetzt, setJetzt] = useState(() => new Date(serverJetzt));
  useEffect(() => {
    const t = window.setInterval(() => setJetzt(new Date()), 60_000);
    return () => window.clearInterval(t);
  }, []);
  const fach = (id: string | null) => faecher.find((f) => f.id === id) ?? null;
  const tage = fuenfWerktage({ stundenplan, ausnahmen, deadlines, pruefungen, todos, fachName: (id) => fach(id)?.name ?? null }, jetzt);
  const alle = tage.flatMap((t) => t.ereignisse.map((e) => ({ ...e, datum: t.datum })));
  // Vorauswahl: der nächste Termin heute, sonst der erste der Woche
  const stunde = (() => {
    const [h, m] = new Intl.DateTimeFormat("de-DE", { hour: "2-digit", minute: "2-digit", hour12: false, timeZone: "Europe/Berlin" }).format(jetzt).split(":").map(Number);
    return h + m / 60;
  })();
  const heute = tage.find((t) => t.heute);
  const vorschlag = heute?.ereignisse.find((e) => e.bis > stunde) ?? alle[0] ?? null;
  const [wahlId, setWahlId] = useState<string | null>(vorschlag ? `${vorschlag.art}-${vorschlag.id}-${heute?.datum ?? alle[0]?.datum}` : null);
  const wahl = alle.find((e) => `${e.art}-${e.id}-${e.datum}` === wahlId) ?? null;
  // Panel wegklicken für die volle Breite des Stundenplans; ein Klick auf einen Termin holt es zurück
  const [panelZu, setPanelZu] = useState(false);
  const panelSichtbar = !panelZu || !wahl;
  const jetztLage = jetztImBand(stunde);
  const { oeffne } = useAufgabenDetail();
  /** Stand der Anwesenheit, wenn der Termin danach fragt, sonst null */
  const anwesenheitFuer = (e: Ereignis, datum: string) => {
    if (e.art !== "stunde") return null;
    const reihe = stundenplan.find((s) => s.id === e.id);
    if (!reihe || !fragtAnwesenheit(datum, reihe.end_zeit, istAusfall(e.status), anwesenheitAb, jetzt)) return null;
    return anwesenheitStand(e.id, datum, anwesenheit);
  };
  const wahlAnwesenheit = wahl ? anwesenheitFuer(wahl, wahl.datum) : null;
  const zaehlAb = anwesenheitAb ?? berlinDatum(jetzt);
  const wahlFach = wahl?.art === "stunde" ? fach(wahl.fachId) : null;
  const fachEintraege = (id: string) => stundenplan.filter((s) => s.fach_id === id);
  /** Zahlen für „5 von 7 da, 2 gefehlt“ direkt am Termin (FEA-163) */
  const wahlZahlen = wahlFach ? fachAnwesenheit(fachEintraege(wahlFach.id), ausnahmen, anwesenheit, zaehlAb, jetzt) : null;
  const [fachOffen, setFachOffen] = useState<{ id: string; jetzt: Date } | null>(null);
  const offenesFach = fachOffen ? fach(fachOffen.id) : null;

  const tagName = (datum: string) => new Intl.DateTimeFormat("de-DE", { weekday: "long", day: "numeric", month: "long", timeZone: "UTC" }).format(new Date(`${datum}T12:00:00Z`));

  return (
    <div className={`tz${panelSichtbar ? "" : " tz-ohne-panel"}`}>
      <div className="tz-band" role="group" aria-label="Woche als Zeitband, 8 bis 20 Uhr">
        <div className="tz-stunden" aria-hidden="true">
          {STUNDEN.map((h) => (
            <span key={h} className="zahl" style={{ "--lage": (h - ZEITBAND.von) / (ZEITBAND.bis - ZEITBAND.von) } as CSSProperties}>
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
              {t.ereignisse.map((e) => {
                const { oben, hoehe } = bandOben(e.von, e.bis);
                const schluessel = `${e.art}-${e.id}-${t.datum}`;
                return (
                  <button
                    key={schluessel}
                    type="button"
                    className={`tz-termin ${e.art}${istAusfall(e.status) ? " ausfall" : ""}`}
                    aria-pressed={panelSichtbar && schluessel === wahlId}
                    style={{ top: `${oben}%`, height: `${hoehe}%`, "--c": istAusfall(e.status) ? "var(--text-3)" : (fachFarbe(fach(e.fachId)?.farbe) ?? "var(--text-3)") } as CSSProperties}
                    onClick={() => {
                      // Erneuter Klick auf den offenen Termin schließt das Panel
                      if (panelSichtbar && schluessel === wahlId) setPanelZu(true);
                      else {
                        setWahlId(schluessel);
                        setPanelZu(false);
                      }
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
                          <Spanne von={e.von} bis={e.bis} />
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

      {panelSichtbar && (
        <aside className="tz-panel" aria-live="polite" aria-label="Ausgewählter Termin">
          {wahl ? (
            <div key={wahlId} className="tz-panel-inhalt">
              <div className="tz-panel-kopf">
                <p className="tz-panel-art">{ART[wahl.art]}</p>
                <button type="button" className="knopf leise klein nur-symbol" aria-label="Details schließen" onClick={() => setPanelZu(true)}>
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
              {wahl.ort && <p className="tz-panel-ort">{wahl.ort}</p>}
              <dl className="tz-panel-dazu">
                <dt>Dazu</dt>
                {wahlFach ? (
                  <dd>{dazu(wahl, wahlFach.name)}</dd>
                ) : (
                  <dd>{dazu(wahl, fach(wahl.fachId)?.name ?? null)}</dd>
                )}
                {wahlZahlen && wahlZahlen.gesamt > 0 && (
                  <>
                    <dt>Anwesenheit</dt>
                    <dd>
                      <span className="zahl">{wahlZahlen.da}</span> von <span className="zahl">{wahlZahlen.gesamt}</span> da,{" "}
                      <span className="zahl">{wahlZahlen.verpasst.length}</span> gefehlt
                      {wahlZahlen.offen.length > 0 && (
                        <>
                          , <span className="zahl">{wahlZahlen.offen.length}</span> offen
                        </>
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
                  <button type="button" className="knopf leise" onClick={() => terminStatusOeffnen({ eintragId: wahl.id, datum: wahl.datum })}>
                    Status ändern
                  </button>
                </div>
              ) : null}
              {wahl.art === "stunde" && wahlAnwesenheit && (
                <div className="anwesenheit-abfrage">
                  <p>Warst du da?</p>
                  <AnwesenheitKnoepfe
                    eintragId={wahl.id}
                    datum={wahl.datum}
                    stand={wahlAnwesenheit}
                    beschriftung={`Anwesenheit am ${tagName(wahl.datum)}`}
                    quelle="kalender"
                  />
                </div>
              )}
              {wahl.art !== "stunde" && (
                <button type="button" className="knopf neben" onClick={() => oeffne(wahl.art === "frist" ? "deadline" : "pruefung", wahl.id)}>
                  <Icon name="pfeil-rechts" groesse={16} />
                  {wahl.art === "frist" ? "Abgabe öffnen" : "Prüfung öffnen"}
                </button>
              )}
            </div>
          ) : (
            <p className="tz-panel-leer">In den nächsten fünf Werktagen steht nichts an.</p>
          )}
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
    </div>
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
