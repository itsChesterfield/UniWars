"use client";

import { useState, useTransition } from "react";
import { usePathname, useRouter } from "next/navigation";
import { nachTerminAntworten, type NachTerminAntwort } from "@/app/aufgabe/nach-termin-actions";
import { Icon } from "@/components/nav-icon";
import { meldung } from "@/components/meldung";
import { DatumFeld } from "@/components/datum-feld";

export type NachTerminFrage = {
  quelle: "deadline" | "pruefung";
  id: string;
  titel: string;
  fachName: string | null;
  termin: string;
  /** Es gibt eine verknüpfte Note ohne Wert: nur dann gibt es „Als 5,0 eintragen“. */
  offeneNote: boolean;
};

const datumFormat = new Intl.DateTimeFormat("de-DE", { weekday: "short", day: "numeric", month: "short", timeZone: "Europe/Berlin" });

/**
 * Paket 6 (Konzept 7.4): Nach einer Abgabe oder Prüfung fragt die App beim nächsten Öffnen einmal „Erledigt?“.
 * Ja: Abgabe erledigt. Nein: „Als 5,0 eintragen“ oder „Termin verschieben“. Schließen merkt sich die Frage ebenfalls,
 * so erscheint sie genau einmal pro Termin. In der Lernrunde wartet sie (lag dort über dem Tipp, Befund 14.12.).
 */
export function NachDemTermin({ fragen }: { fragen: NachTerminFrage[] }) {
  const router = useRouter();
  const imLernmodus = usePathname().startsWith("/karteikarten/lernen");
  const [erledigt, setErledigt] = useState<string[]>([]);
  const [schritt, setSchritt] = useState<"frage" | "nein" | "verschieben">("frage");
  const [neuerTermin, setNeuerTermin] = useState("");
  const [wartet, starten] = useTransition();

  const frage = fragen.find((f) => !erledigt.includes(`${f.quelle}:${f.id}`));
  if (!frage || imLernmodus) return null;
  const istPruefung = frage.quelle === "pruefung";

  function antworten(antwort: NachTerminAntwort) {
    if (!frage) return;
    const f = frage;
    starten(async () => {
      try {
        await nachTerminAntworten(f.quelle, f.id, antwort);
      } catch (e) {
        meldung(e instanceof Error ? e.message : "Speichern hat nicht geklappt.");
        return;
      }
      setErledigt((alt) => [...alt, `${f.quelle}:${f.id}`]);
      setSchritt("frage");
      setNeuerTermin("");
      if (antwort.art === "fuenf") meldung("Als 5,0 eingetragen.");
      if (antwort.art === "verschieben") meldung("Termin verschoben.");
      router.refresh();
    });
  }

  return (
    <section
      className="anwesenheit-frage nach-termin-frage"
      aria-label="Nach dem Termin"
      onKeyDown={(e) => {
        if (e.key === "Escape" && !wartet) antworten({ art: "nein" });
      }}
    >
      {schritt === "frage" && (
        <>
          <p>
            <strong>{frage.titel}</strong> {istPruefung ? "geschrieben?" : "erledigt?"}
            <span className="anwesenheit-frage-zeit">
              {" "}
              {frage.fachName ? `${frage.fachName}, ` : ""}
              {datumFormat.format(new Date(frage.termin))}
            </span>
          </p>
          <div className="anwesenheit-frage-knoepfe">
            <button type="button" className="knopf neben klein" disabled={wartet} onClick={() => antworten({ art: "ja" })}>
              Ja
            </button>
            <button type="button" className="knopf leise klein" disabled={wartet} onClick={() => setSchritt("nein")}>
              Nein
            </button>
            <button type="button" className="knopf leise klein nur-symbol" aria-label="Schließen" disabled={wartet} onClick={() => antworten({ art: "nein" })}>
              <Icon name="schliessen" />
            </button>
          </div>
        </>
      )}
      {schritt === "nein" && (
        <>
          <p>Wie geht es mit <strong>{frage.titel}</strong> weiter?</p>
          <div className="anwesenheit-frage-knoepfe">
            {frage.offeneNote && (
              <button type="button" className="knopf leise klein" disabled={wartet} onClick={() => antworten({ art: "fuenf" })}>
                Als 5,0 eintragen
              </button>
            )}
            <button type="button" className="knopf neben klein" disabled={wartet} onClick={() => setSchritt("verschieben")}>
              Termin verschieben
            </button>
            <button type="button" className="knopf leise klein nur-symbol" aria-label="Schließen" disabled={wartet} onClick={() => antworten({ art: "nein" })}>
              <Icon name="schliessen" />
            </button>
          </div>
        </>
      )}
      {schritt === "verschieben" && (
        <form
          className="nach-termin-verschieben"
          onSubmit={(e) => {
            e.preventDefault();
            if (neuerTermin) antworten({ art: "verschieben", neuerTermin: new Date(neuerTermin).toISOString() });
          }}
        >
          <label htmlFor="nach-termin-neu">Neuer Termin für {frage.titel}</label>
          <DatumFeld id="nach-termin-neu" art="zeit" standardZeit="09:00" required value={neuerTermin} onChange={setNeuerTermin} />
          <div className="anwesenheit-frage-knoepfe">
            <button type="submit" className="knopf neben klein" disabled={wartet || !neuerTermin}>
              Speichern
            </button>
            <button type="button" className="knopf leise klein" disabled={wartet} onClick={() => setSchritt("nein")}>
              Zurück
            </button>
          </div>
        </form>
      )}
    </section>
  );
}
