"use client";

import { fachFarbe } from "@/lib/fach-farben";
import type { CSSProperties } from "react";
import { NoteManager } from "@/components/note-manager";
import { RollText } from "@/components/bewegung/roll-text";
import type { FachOption } from "@/lib/fach-option";
import { nachFachGruppieren } from "@/lib/fach-gruppen";
import { notenText, type Gesamtnote } from "@/lib/noten";
import type { Tables } from "@/lib/supabase/types";

type Note = Tables<"note">;

/**
 * Noten nach Fach: oben die Modulnote groß, darunter ihre Teilnoten (statt einer Liste aller Noten
 * und einer zweiten Liste „Modulnoten“). Reihenfolge wie die Fächer, archivierte Fächer zuletzt.
 */
export function NotenNachFach({
  noten,
  faecher,
  gesamt,
  neuIds,
  schluessel,
}: {
  noten: Note[];
  faecher: FachOption[];
  gesamt: Gesamtnote;
  neuIds?: ReadonlySet<string>;
  /** Wechselt, wenn sich die Daten ändern: Listen neu aufbauen */
  schluessel: string;
}) {
  const gruppen = nachFachGruppieren(noten, (n) => n.fach_id, faecher);

  return (
    <div className="fach-gruppen">
      {gruppen.map(({ fach, eintraege }) => {
        const id = `noten-fach-${fach?.id ?? "archiv"}`;
        const modul = fach ? gesamt.module.find((m) => m.fachId === fach.id) : undefined;
        const meta = modul
          ? [
              `${modul.teile} ${modul.teile === 1 ? "Note" : "Noten"}`,
              gesamt.nachEcts ? (modul.ects ? `${modul.ects.toLocaleString("de-DE")} ECTS` : "ohne ECTS") : null,
              modul.vorlaeufig ? "vorläufig" : null,
              modul.note !== null && modul.note > 4 ? "nicht bestanden" : null,
            ]
              .filter(Boolean)
              .join(", ")
          : null;
        return (
          <section key={id} className="fach-gruppe" aria-labelledby={id}>
            <div className="fach-gruppe-kopf">
              <i className="menue-farbe" style={{ "--c": fachFarbe(fach?.farbe) ?? "var(--text-3)" } as CSSProperties} aria-hidden />
              <div className="fach-gruppe-name">
                <h3 id={id}>{fach?.name ?? "Archivierte Fächer"}</h3>
                {meta && <span className="abschnitt-info">{meta}</span>}
              </div>
              {fach && (
                <span className={`note-wert zahl modulnote${modul?.note == null ? " ausstehend" : ""}`}>
                  {modul?.note == null ? "noch ohne Note" : (
                    <>
                      <span className="sr-only">Modulnote </span>
                      <RollText wert={notenText(modul.note)} />
                    </>
                  )}
                </span>
              )}
            </div>
            <NoteManager key={`${id}-${schluessel}`} initialNotes={eintraege} neuIds={neuIds} faecher={faecher} embedded versteckeErstellen fachAusblenden />
          </section>
        );
      })}
    </div>
  );
}
