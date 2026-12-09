"use client";

import { MaterialDialog } from "@/components/dateiablage/material-dialog";
import { AnwesenheitKnoepfe } from "@/components/anwesenheit-knoepfe";
import { erlaubteFehltermine, fachAnwesenheit, anwesenheitStand, type AnwesenheitTermin, type ErfassungMitEintrag } from "@/lib/anwesenheit";
import type { StatusAusnahme } from "@/lib/termin-status";
import type { Tables } from "@/lib/supabase/types";

type Fach = Tables<"fach">;
type Eintrag = Tables<"stundenplan_eintrag">;

/** Höchstens so viele offene Termine im Dialog; ältere bleiben im Kalender beantwortbar. */
const MAX_OFFEN = 8;

const datumLang = (datum: string) =>
  new Intl.DateTimeFormat("de-DE", { weekday: "short", day: "numeric", month: "long", timeZone: "UTC" }).format(new Date(`${datum}T12:00:00Z`));
const datumKurz = (datum: string) =>
  new Intl.DateTimeFormat("de-DE", { day: "2-digit", month: "2-digit", year: "numeric", timeZone: "UTC" }).format(new Date(`${datum}T12:00:00Z`));

/**
 * FEA-163, Paket 3: Klick auf ein Fach. Anwesenheit über alle Stundenplan-Einträge des Fachs,
 * verpasste und offene Termine; mit Anwesenheitspflicht zusätzlich die noch erlaubten Fehltermine.
 */
export function FachAnwesenheit({
  fach,
  eintraege,
  ausnahmen,
  erfasst,
  von,
  jetzt,
  schliessen,
  onFehltage,
}: {
  fach: Fach;
  /** Stundenplan-Einträge dieses Fachs */
  eintraege: Eintrag[];
  ausnahmen: StatusAusnahme[];
  erfasst: ErfassungMitEintrag[];
  /** Zählbeginn (JJJJ-MM-TT) */
  von: string;
  jetzt: Date;
  schliessen: () => void;
  /** Neuer Fehltage-Zähler nach einer Antwort */
  onFehltage: (fehltage: number) => void;
}) {
  const stand = fachAnwesenheit(eintraege, ausnahmen, erfasst, von, jetzt);
  const erlaubt = fach.anwesenheitspflicht ? erlaubteFehltermine(fach.max_fehltage, fach.fehltage_genutzt) : null;
  const zeit = (t: AnwesenheitTermin) => {
    const e = eintraege.find((x) => x.id === t.eintragId);
    return e ? `${e.start_zeit.slice(0, 5)} bis ${e.end_zeit.slice(0, 5)}` : "";
  };

  const zeile = (t: AnwesenheitTermin) => (
    <li key={`${t.eintragId}:${t.datum}`} className="fach-anw-termin">
      <span>
        <time dateTime={t.datum}>{datumLang(t.datum)}</time>
        {eintraege.length > 1 && (
          <>
            , <span className="zahl">{zeit(t)}</span>
          </>
        )}
      </span>
      <AnwesenheitKnoepfe
        eintragId={t.eintragId}
        datum={t.datum}
        stand={anwesenheitStand(t.eintragId, t.datum, erfasst)}
        beschriftung={`Anwesenheit am ${datumLang(t.datum)}`}
        quelle="fach"
        onGeaendert={(_, fehltage) => onFehltage(fehltage)}
      />
    </li>
  );

  return (
    <MaterialDialog titel={fach.name} schliessen={schliessen}>
      <div className="fach-anw">
        {eintraege.length === 0 ? (
          <p className="fach-anw-satz">Für dieses Fach gibt es keine Termine im Stundenplan. Leg sie unter Termine an, dann lässt sich die Anwesenheit erfassen.</p>
        ) : (
          <>
            <p className="fach-anw-satz">
              {stand.gesamt === 0 ? (
                "Seit Beginn der Zählung gab es noch keinen Termin."
              ) : (
                <>
                  Anwesenheit: <span className="zahl">{stand.da}</span> von <span className="zahl">{stand.gesamt}</span>
                </>
              )}
            </p>
            {erlaubt !== null && (
              <p className={`fach-anw-satz${erlaubt === 0 ? " fach-anw-grenze" : ""}`}>
                {erlaubt === 0 ? (
                  "Keine Fehltermine mehr erlaubt."
                ) : (
                  <>
                    Noch <span className="zahl">{erlaubt}</span> {erlaubt === 1 ? "Fehltermin" : "Fehltermine"} erlaubt.
                  </>
                )}
              </p>
            )}
            <p className="fach-anw-hinweis">Gezählt ab {datumKurz(von)}.</p>

            {stand.offen.length > 0 && (
              <section aria-labelledby={`fach-anw-offen-${fach.id}`}>
                <h3 id={`fach-anw-offen-${fach.id}`} className="fach-anw-titel">
                  Noch offen
                </h3>
                <ul className="fach-anw-liste">{stand.offen.slice(0, MAX_OFFEN).map(zeile)}</ul>
              </section>
            )}

            <section aria-labelledby={`fach-anw-verpasst-${fach.id}`}>
              <h3 id={`fach-anw-verpasst-${fach.id}`} className="fach-anw-titel">
                Verpasst
              </h3>
              {stand.verpasst.length === 0 ? (
                <p className="fach-anw-hinweis">Kein Termin verpasst.</p>
              ) : (
                <ul className="fach-anw-liste">{stand.verpasst.map(zeile)}</ul>
              )}
            </section>
          </>
        )}
      </div>
    </MaterialDialog>
  );
}
