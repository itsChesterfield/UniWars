"use client";

import { useEffect, useId, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  terminStatusSetzen,
  terminVerwaltungLaden,
  terminZuruecksetzen,
  type TerminStatusInput,
  type TerminVerwaltung,
} from "@/app/stundenplan/actions";
import { MaterialDialog } from "@/components/dateiablage/material-dialog";
import { kommendeDaten, wirksamerStatus, type Besonderheit, type Ort, type TerminStatus } from "@/lib/termin-status";
import { berlinDatum } from "@/lib/zeit";
import { track } from "@/lib/analytics";
import type { Enums } from "@/lib/supabase/types";

/** Ereignis: Status-Dialog öffnen, detail: { eintragId?, datum?, fachId? } (FEA-130) */
export const TERMIN_STATUS_OEFFNEN = "termin-status-oeffnen";

export type TerminStatusStart = { eintragId?: string; datum?: string; fachId?: string };

/** Öffnet den Status-Dialog; ohne Vorauswahl wählt man Fach, Termin und Datum im Dialog. */
export function terminStatusOeffnen(start: TerminStatusStart = {}): void {
  window.dispatchEvent(new CustomEvent<TerminStatusStart>(TERMIN_STATUS_OEFFNEN, { detail: start }));
}

const WOCHEN = 16;
const TAG_KURZ: Record<Enums<"wochentag">, string> = { MO: "Mo", DI: "Di", MI: "Mi", DO: "Do", FR: "Fr", SA: "Sa", SO: "So" };
const ORTE: { wert: Ort; text: string }[] = [
  { wert: "PRAESENZ", text: "Präsenz" },
  { wert: "ONLINE", text: "Online" },
];
const BESONDERHEITEN: { wert: Besonderheit; text: string }[] = [
  { wert: "KEINE", text: "Keine" },
  { wert: "AUSFALL", text: "Ausfall" },
  { wert: "GASTVORTRAG", text: "Gastvortrag" },
];
const GELTUNGEN: { wert: TerminStatusInput["geltung"]; text: string }[] = [
  { wert: "einmalig", text: "Einmalig" },
  { wert: "woechentlich", text: "Wöchentlich" },
  { wert: "tage", text: "Bestimmte Tage" },
];

type Eintrag = TerminVerwaltung["eintraege"][number];

const zeit = (z: string) => z.slice(0, 5);
const terminText = (e: Eintrag) => `${TAG_KURZ[e.tag]} ${zeit(e.start_zeit)} bis ${zeit(e.end_zeit)}${e.raum ? `, Raum ${e.raum}` : ""}`;
const datumText = (datum: string) =>
  new Intl.DateTimeFormat("de-DE", { weekday: "short", day: "numeric", month: "numeric", year: "numeric", timeZone: "UTC" }).format(new Date(`${datum}T12:00:00Z`));
const statusText = (s: TerminStatus) =>
  [s.ort === "ONLINE" ? "Online" : "Präsenz", s.besonderheit === "AUSFALL" ? "fällt aus" : s.besonderheit === "GASTVORTRAG" ? "Gastvortrag" : null]
    .filter(Boolean)
    .join(", ");

/**
 * Status für Unterrichtsblöcke (FEA-130): Ort und Besonderheit setzen, einmalig, wöchentlich oder an bestimmten Tagen.
 * Einmal im Hub-Layout eingebunden; geöffnet über `terminStatusOeffnen` (Klick im Kalender oder Befehlspalette).
 */
export function TerminStatusDialog() {
  const [start, setStart] = useState<TerminStatusStart | null>(null);

  useEffect(() => {
    function oeffnen(e: Event) {
      const detail = (e as CustomEvent<TerminStatusStart>).detail ?? {};
      setStart({ ...detail });
      track("termin_status_geoeffnet", { vorauswahl: detail.eintragId ? "termin" : detail.fachId ? "fach" : "keine" });
    }
    window.addEventListener(TERMIN_STATUS_OEFFNEN, oeffnen);
    return () => window.removeEventListener(TERMIN_STATUS_OEFFNEN, oeffnen);
  }, []);

  if (!start) return null;
  // Neuer Schlüssel je Öffnen: Jede Öffnung startet mit frischem Zustand
  return <Verwaltung key={JSON.stringify(start)} start={start} schliessen={() => setStart(null)} />;
}

function Verwaltung({ start, schliessen }: { start: TerminStatusStart; schliessen: () => void }) {
  const router = useRouter();
  const id = useId();
  const [daten, setDaten] = useState<TerminVerwaltung | null>(null);
  const [ladeFehler, setLadeFehler] = useState(false);
  const [fehler, setFehler] = useState<string | null>(null);
  const [wartet, starten] = useTransition();

  const [fachId, setFachId] = useState(start.fachId ?? "");
  const [eintragId, setEintragId] = useState(start.eintragId ?? "");
  const [datum, setDatum] = useState(start.datum ?? "");
  const [geltung, setGeltung] = useState<TerminStatusInput["geltung"]>("einmalig");
  const [ort, setOrt] = useState<Ort | null>(null);
  const [besonderheit, setBesonderheit] = useState<Besonderheit | null>(null);
  // null: nur das gewählte Datum
  const [tage, setTage] = useState<Set<string> | null>(start.datum ? new Set([start.datum]) : null);

  useEffect(() => {
    let ab = false;
    terminVerwaltungLaden()
      .then((d) => {
        if (ab) return;
        setDaten(d);
        // Vorauswahl ergänzen: Fach zum Termin, einziger Termin eines Fachs
        const e = d.eintraege.find((x) => x.id === start.eintragId);
        if (e) setFachId(e.fach_id);
        else if (start.fachId) {
          const imFach = d.eintraege.filter((x) => x.fach_id === start.fachId);
          if (imFach.length === 1) setEintragId(imFach[0].id);
        }
      })
      .catch(() => {
        if (!ab) setLadeFehler(true);
      });
    return () => {
      ab = true;
    };
  }, [start.eintragId, start.fachId]);

  const faecherMitTermin = daten ? daten.faecher.filter((f) => daten.eintraege.some((e) => e.fach_id === f.id)) : [];
  const termine = daten ? daten.eintraege.filter((e) => e.fach_id === fachId) : [];
  const eintrag = daten?.eintraege.find((e) => e.id === eintragId) ?? null;
  const ausnahmen = daten?.ausnahmen ?? [];
  const heute = berlinDatum(new Date());
  const moeglicheDaten = eintrag ? kommendeDaten(eintrag.tag, new Date(), WOCHEN) : [];
  // Ein Datum aus dem Kalender kann vor dem Montag dieser Woche liegen: dann steht es mit in der Liste
  const datenListe = eintrag && datum && !moeglicheDaten.includes(datum) ? [datum, ...moeglicheDaten] : moeglicheDaten;
  const gewaehltesDatum = datum || datenListe.find((d) => d >= heute) || datenListe[0] || "";
  const status = eintrag && gewaehltesDatum ? wirksamerStatus(eintrag, ausnahmen, gewaehltesDatum) : null;
  const basis = eintrag ? (geltung === "woechentlich" ? { ort: eintrag.ort, besonderheit: eintrag.besonderheit } : status) : null;
  const zeigeOrt = ort ?? basis?.ort ?? "PRAESENZ";
  const zeigeBesonderheit = besonderheit ?? basis?.besonderheit ?? "KEINE";
  const tageAuswahl = tage ?? new Set(gewaehltesDatum ? [gewaehltesDatum] : []);
  const zuruecksetzbar = eintrag
    ? (geltung === "tage" ? [...tageAuswahl] : [gewaehltesDatum]).filter((d) => wirksamerStatus(eintrag, ausnahmen, d).abweichend)
    : [];
  const geaendert = ort !== null || besonderheit !== null;

  function terminWaehlen(neu: string) {
    setEintragId(neu);
    setDatum("");
    setTage(null);
    setOrt(null);
    setBesonderheit(null);
  }

  function nachSpeichern(ergebnis: { ok: true } | { ok: false; fehler: string }, art: string) {
    if (!ergebnis.ok) {
      setFehler(ergebnis.fehler);
      return;
    }
    track("termin_status_gespeichert", { art });
    router.refresh();
    schliessen();
  }

  function speichern() {
    if (!eintrag || !geaendert) return;
    setFehler(null);
    const liste = geltung === "woechentlich" ? [] : geltung === "tage" ? [...tageAuswahl].sort() : [gewaehltesDatum];
    if (geltung !== "woechentlich" && liste.length === 0) {
      setFehler("Bitte mindestens einen Tag auswählen.");
      return;
    }
    starten(async () => {
      try {
        const ergebnis = await terminStatusSetzen({
          eintragId: eintrag.id,
          geltung,
          daten: liste,
          ...(ort !== null ? { ort } : {}),
          ...(besonderheit !== null ? { besonderheit } : {}),
        });
        nachSpeichern(ergebnis, geltung);
      } catch {
        setFehler("Speichern hat nicht geklappt.");
      }
    });
  }

  function zuruecksetzen() {
    if (!eintrag || zuruecksetzbar.length === 0) return;
    setFehler(null);
    starten(async () => {
      try {
        nachSpeichern(await terminZuruecksetzen({ eintragId: eintrag.id, daten: zuruecksetzbar }), "zuruecksetzen");
      } catch {
        setFehler("Zurücksetzen hat nicht geklappt.");
      }
    });
  }

  const fachName = daten?.faecher.find((f) => f.id === fachId)?.name;

  return (
    <MaterialDialog titel={fachName ? `${fachName}: Vorlesung verwalten` : "Vorlesung verwalten"} schliessen={schliessen}>
      {ladeFehler ? (
        <p className="formular-fehler" role="alert">
          Die Termine konnten nicht geladen werden.
        </p>
      ) : !daten ? (
        <p className="ts-hinweis" aria-busy="true">
          Termine werden geladen.
        </p>
      ) : faecherMitTermin.length === 0 ? (
        <p className="ts-hinweis">Noch kein Stundenplan. Trag zuerst eine Veranstaltung ein.</p>
      ) : (
        <form
          className="ts-form"
          onSubmit={(e) => {
            e.preventDefault();
            speichern();
          }}
        >
          <div className="ts-auswahl">
            <label htmlFor={`${id}-fach`}>Fach</label>
            <select
              className="field"
              id={`${id}-fach`}
              value={fachId}
              onChange={(e) => {
                setFachId(e.target.value);
                const imFach = daten.eintraege.filter((x) => x.fach_id === e.target.value);
                terminWaehlen(imFach.length === 1 ? imFach[0].id : "");
              }}
            >
              <option value="" disabled>
                Fach wählen
              </option>
              {faecherMitTermin.map((f) => (
                <option key={f.id} value={f.id}>
                  {f.name}
                </option>
              ))}
            </select>

            <label htmlFor={`${id}-termin`}>Termin</label>
            <select className="field" id={`${id}-termin`} value={eintragId} onChange={(e) => terminWaehlen(e.target.value)} disabled={!fachId}>
              <option value="" disabled>
                Termin wählen
              </option>
              {termine.map((e) => (
                <option key={e.id} value={e.id}>
                  {terminText(e)}
                </option>
              ))}
            </select>

            {eintrag && geltung !== "woechentlich" && (
              <>
                <label htmlFor={`${id}-datum`}>Datum</label>
                <select
                  className="field"
                  id={`${id}-datum`}
                  value={gewaehltesDatum}
                  onChange={(e) => {
                    setDatum(e.target.value);
                    setTage(new Set([e.target.value]));
                    setOrt(null);
                    setBesonderheit(null);
                  }}
                >
                  {datenListe.map((d) => (
                    <option key={d} value={d}>
                      {datumText(d)}, {statusText(wirksamerStatus(eintrag, ausnahmen, d))}
                    </option>
                  ))}
                </select>
              </>
            )}
          </div>

          {eintrag && (
            <>
              <Wahl name={`${id}-ort`} legende="Ort" optionen={ORTE} wert={zeigeOrt} setzen={setOrt} />
              <Wahl name={`${id}-besonderheit`} legende="Besonderheit" optionen={BESONDERHEITEN} wert={zeigeBesonderheit} setzen={setBesonderheit} />
              <Wahl name={`${id}-geltung`} legende="Gilt" optionen={GELTUNGEN} wert={geltung} setzen={setGeltung} />

              {geltung === "woechentlich" && (
                <p className="ts-hinweis">Gilt für alle Wochen ohne eigenen Einzeltag.</p>
              )}

              {geltung === "tage" && (
                <fieldset className="ts-tage">
                  <legend>Tage</legend>
                  <ul>
                    {datenListe.map((d) => (
                      <li key={d}>
                        <label>
                          <input
                            type="checkbox"
                            checked={tageAuswahl.has(d)}
                            onChange={(e) => {
                              const neu = new Set(tageAuswahl);
                              if (e.target.checked) neu.add(d);
                              else neu.delete(d);
                              setTage(neu);
                            }}
                          />
                          <span>{datumText(d)}</span>
                          <span className="ts-stand">{statusText(wirksamerStatus(eintrag, ausnahmen, d))}</span>
                        </label>
                      </li>
                    ))}
                  </ul>
                </fieldset>
              )}

              {fehler && (
                <p className="formular-fehler" role="alert">
                  {fehler}
                </p>
              )}

              <div className="dat-auswahl-form">
                <button type="submit" className="knopf haupt klein" disabled={!geaendert || wartet} aria-busy={wartet}>
                  {wartet ? "Speichern…" : "Speichern"}
                </button>
                {geltung !== "woechentlich" && zuruecksetzbar.length > 0 && (
                  <button type="button" className="knopf leise klein" disabled={wartet} onClick={zuruecksetzen}>
                    Auf Standard setzen
                  </button>
                )}
              </div>
            </>
          )}
        </form>
      )}
    </MaterialDialog>
  );
}

/** Eine Auswahl als Radiogruppe: mit Tab hinein, mit den Pfeiltasten wählen. */
function Wahl<T extends string>({
  name,
  legende,
  optionen,
  wert,
  setzen,
}: {
  name: string;
  legende: string;
  optionen: { wert: T; text: string }[];
  wert: T;
  setzen: (wert: T) => void;
}) {
  return (
    <fieldset className="ts-wahl">
      <legend>{legende}</legend>
      {optionen.map((o) => (
        <label key={o.wert}>
          <input type="radio" name={name} value={o.wert} checked={wert === o.wert} onChange={() => setzen(o.wert)} />
          {o.text}
        </label>
      ))}
    </fieldset>
  );
}
