"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { anwesenheitEntfernen, anwesenheitSetzen } from "@/app/fach/actions";
import { meldung } from "@/components/meldung";
import { track } from "@/lib/analytics";
import { terminVorbei, type AnwesenheitStand } from "@/lib/anwesenheit";

/**
 * FEA-163: „Anwesend“ und „Gefehlt“ für einen vergangenen Termin (Kalender, Fach-Dialog).
 * Ein zweiter Klick auf die gewählte Antwort nimmt sie zurück, der Termin ist dann wieder offen.
 */
export function AnwesenheitKnoepfe({
  eintragId,
  datum,
  stand,
  beschriftung,
  quelle,
  neuLaden = true,
  onGeaendert,
}: {
  eintragId: string;
  datum: string;
  stand: AnwesenheitStand;
  /** Für Screenreader, z. B. „Anwesenheit am 7. Dezember“ */
  beschriftung: string;
  /** Für die Auswertung: wo geantwortet wurde */
  quelle: "kalender" | "fach";
  /** Danach die Seite neu laden (aus, wenn die Ansicht den Stand selbst nachführt) */
  neuLaden?: boolean;
  /** Neuer Stand und neuer Fehltage-Zähler des Fachs */
  onGeaendert?: (stand: AnwesenheitStand, fehltage: number) => void;
}) {
  const router = useRouter();
  const [anzeige, setAnzeige] = useState(stand);
  const [vonAussen, setVonAussen] = useState(stand);
  const [wartet, starten] = useTransition();
  // Neuer Stand von außen (nach router.refresh): übernehmen
  if (vonAussen !== stand) {
    setVonAussen(stand);
    setAnzeige(stand);
  }

  function waehlen(ziel: "da" | "gefehlt") {
    const neu: AnwesenheitStand = anzeige === ziel ? "offen" : ziel;
    const vorher = anzeige;
    setAnzeige(neu);
    starten(async () => {
      const ergebnis =
        neu === "offen"
          ? await anwesenheitEntfernen(eintragId, datum).catch(() => null)
          : await anwesenheitSetzen(eintragId, datum, neu === "da").catch(() => null);
      if (!ergebnis?.ok) {
        setAnzeige(vorher);
        meldung(ergebnis?.fehler ?? "Speichern hat nicht geklappt.");
        return;
      }
      track("anwesenheit_erfasst", { stand: neu, quelle });
      onGeaendert?.(neu, ergebnis.fehltage);
      if (neuLaden) router.refresh();
    });
  }

  return (
    <div className="anwesenheit-knoepfe" role="group" aria-label={beschriftung} aria-busy={wartet}>
      <button type="button" className="knopf leise klein" aria-pressed={anzeige === "da"} disabled={wartet} onClick={() => waehlen("da")}>
        Anwesend
      </button>
      <button type="button" className="knopf leise klein" aria-pressed={anzeige === "gefehlt"} disabled={wartet} onClick={() => waehlen("gefehlt")}>
        Gefehlt
      </button>
    </div>
  );
}

/** Kleine Marke an vergangenen Terminen ohne Antwort. */
export function AnwesenheitOffenMarke() {
  return (
    <span className="anwesenheit-offen">
      <span className="sr-only">, Anwesenheit </span>offen
    </span>
  );
}

/** Soll ein Termin nach Anwesenheit fragen? Vorbei, nicht ausgefallen, nicht vor dem Zählbeginn. */
export function fragtAnwesenheit(datum: string, endZeit: string, ausfall: boolean, von: string | undefined, jetzt: Date): boolean {
  return !ausfall && von !== undefined && datum >= von && terminVorbei(datum, endZeit, jetzt);
}
