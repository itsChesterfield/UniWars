"use client";

import { useMemo } from "react";
import { ART_NAMEN } from "@/lib/aufgabe";
import { aufgabenAusZeilen } from "@/lib/aufgaben-liste";
import { absolutesDatum } from "@/lib/countdown";
import { fachUebersicht, prozentText } from "@/lib/gewichtung";
import { notenText } from "@/lib/noten";
import type { Tables } from "@/lib/supabase/types";
import { useAufgabenDetail } from "@/lib/use-aufgaben-detail";

function nochText(tage: number | null, erledigt: boolean) {
  if (erledigt) return "erledigt";
  if (tage === null) return "–";
  if (tage === 0) return "heute";
  if (tage < 0) return tage === -1 ? "seit gestern" : `seit ${-tage} Tagen`;
  return tage === 1 ? "morgen" : `${tage} Tage`;
}

/** Übersicht oben auf der Fach-Seite (Konzept 7.5): Abgaben und Prüfungen, darunter Schnitt und offene Gewichtung. */
export function FachUebersicht({
  fachId,
  fachName,
  deadlines,
  todos,
  pruefungen,
  noten,
  serverJetzt,
}: {
  fachId: string;
  fachName: string;
  deadlines: Tables<"deadline">[];
  todos: Tables<"todo">[];
  pruefungen: Tables<"pruefung">[];
  noten: Tables<"note">[];
  serverJetzt: string;
}) {
  const { oeffne } = useAufgabenDetail();
  const jetzt = useMemo(() => new Date(serverJetzt), [serverJetzt]);
  const { zeilen, schnitt, offen } = useMemo(
    () => fachUebersicht(aufgabenAusZeilen({ todos, deadlines, pruefungen, noten }), noten, fachId, jetzt),
    [todos, deadlines, pruefungen, noten, fachId, jetzt],
  );
  if (zeilen.length === 0) return null;

  return (
    <section className="fach-uebersicht" aria-labelledby="fach-uebersicht-titel">
      <h2 id="fach-uebersicht-titel" className="abschnitt-titel">
        Abgaben und Prüfungen in {fachName}
      </h2>
      <div className="fach-uebersicht-rahmen">
        <table>
          <thead>
            <tr>
              <th scope="col">Art</th>
              <th scope="col">Titel</th>
              <th scope="col" className="termin">Termin</th>
              <th scope="col">Noch</th>
              <th scope="col" className="zahl">
                Gewichtung
              </th>
              <th scope="col" className="zahl">
                Note
              </th>
            </tr>
          </thead>
          <tbody>
            {zeilen.map((z) => {
              return (
                <tr key={z.schluessel} className={z.erledigt ? "erledigt" : undefined}>
                  <td>
                    <span className={`aufgabe-art ${z.art === "PRUEFUNG" ? "pruefung" : "abgabe"}`}>{ART_NAMEN[z.art]}</span>
                  </td>
                  <th scope="row">
                    <button type="button" className="fach-uebersicht-titel" onClick={() => oeffne(z.quelle, z.id)}>
                      {z.titel}
                    </button>
                  </th>
                  <td className="termin">{z.termin ? absolutesDatum(z.termin, jetzt.getTime()) : "–"}</td>
                  <td>{nochText(z.nochTage, z.erledigt)}</td>
                  <td className="zahl">{z.gewichtung !== null ? prozentText(z.gewichtung) : "–"}</td>
                  <td className="zahl">{z.note !== null ? notenText(z.note) : "–"}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <p className="fach-uebersicht-summe">
        {schnitt !== null ? `Schnitt bisher ${notenText(schnitt)}` : "Noch keine Note eingetragen"}, offene Gewichtung {prozentText(offen)}
      </p>
    </section>
  );
}
