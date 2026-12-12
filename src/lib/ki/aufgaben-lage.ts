/**
 * Paket 9: Aufgaben für den KI-Assistenten im gemeinsamen Typ (Aufgabe, Abgabe, Prüfung) mit Dringlichkeit,
 * Bearbeitungszeitraum und Gewichtung. Reine Rechnung, getestet in aufgaben-lage.test.ts.
 */
import type { Aufgabe } from "../aufgabe.ts";
import { ART_NAMEN } from "../aufgabe.ts";
import { istInInbox, istOffen, istUeberfaellig } from "../aufgabe-regeln.ts";
import { dringlichkeit, nachDringlichkeit } from "../dringlichkeit.ts";

export type KiAufgabe = {
  id: string;
  quelle: Aufgabe["quelle"];
  art: string;
  titel: string;
  fach: string | null;
  fertig_bis: string | null;
  selbst_bis: string | null;
  bearbeitung: string | null;
  gewichtung_prozent: number | null;
  unteraufgaben: string | null;
  geschaetzt_min: number | null;
  dringlichkeit: number;
  inbox: boolean;
  ueberfaellig: boolean;
};

/** Offene Hauptaufgaben nach Dringlichkeit, optional gefiltert, höchstens `max`. */
export function kiAufgaben(
  aufgaben: readonly Aufgabe[],
  jetzt: Date,
  fachName: (id: string | null) => string | null,
  filter: { fachId?: string | null; art?: Aufgabe["art"] | null; max?: number } = {},
): KiAufgabe[] {
  // Dieselbe Reihenfolge wie Aufgabenliste und Hub: Stufe zuerst, dann Punkte
  const offen = aufgaben.filter((a) => istOffen(a) && !a.istUnteraufgabe && (!filter.fachId || a.fachId === filter.fachId) && (!filter.art || a.art === filter.art));
  return nachDringlichkeit(offen, jetzt, aufgaben)
    .slice(0, filter.max ?? 30)
    .map((a) => ({ a, d: dringlichkeit(a, jetzt) }))
    .map(({ a, d }) => ({
      id: a.id,
      quelle: a.quelle,
      art: ART_NAMEN[a.art],
      titel: a.titel,
      fach: fachName(a.fachId),
      fertig_bis: a.fertigBis,
      selbst_bis: a.selbstBis,
      bearbeitung: a.bearbeitungVon && a.bearbeitungBis ? `${a.bearbeitungVon} bis ${a.bearbeitungBis}` : null,
      gewichtung_prozent: a.gewichtung,
      unteraufgaben: a.unteraufgaben.gesamt ? `${a.unteraufgaben.erledigt} von ${a.unteraufgaben.gesamt}` : null,
      geschaetzt_min: a.zeitschaetzungMin,
      dringlichkeit: Math.round(d * 10) / 10,
      inbox: istInInbox(a, jetzt),
      ueberfaellig: istUeberfaellig(a, jetzt),
    }));
}
