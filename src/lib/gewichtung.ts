/**
 * Gewichtung von Abgaben und Prüfungen in Prozent (Paket 5, Entscheidung 3.2: Prozent stehen in note.gewicht).
 * Reine Funktionen, getestet in gewichtung.test.ts.
 */
import type { Aufgabe, AufgabeQuelle } from "./aufgabe.ts";
import { gewichteterSchnitt, type NotenEintrag } from "./noten.ts";
import { berlinTageZwischen } from "./zeit.ts";

/** „40“, „40 %“, „12,5“ → Zahl; leer → null; alles andere → "fehler". 0 heißt: zählt nicht zur Note. */
export function gewichtungLesen(text: string): number | null | "fehler" {
  const roh = text.replace("%", "").trim().replace(",", ".");
  if (!roh) return null;
  if (!/^\d+(\.\d+)?$/.test(roh)) return "fehler";
  const zahl = Number(roh);
  return zahl >= 0 && zahl <= 100 ? Math.round(zahl * 100) / 100 : "fehler";
}

export const GEWICHTUNG_FEHLER = "Bitte gib die Gewichtung in Prozent an, zwischen 0 und 100.";

/** Prozent als Text: „40 %“, „12,5 %“. */
export function prozentText(wert: number): string {
  return `${wert.toLocaleString("de-DE", { maximumFractionDigits: 2 })} %`;
}

/** Noch nicht verteilte Gewichtung im Fach; muss nicht 0 werden (Konzept 7.1). */
export function offeneGewichtung(gewichte: readonly number[]): number {
  return Math.max(0, Math.round((100 - gewichte.reduce((s, g) => s + g, 0)) * 100) / 100);
}

export type UebersichtZeile = {
  schluessel: string;
  quelle: AufgabeQuelle;
  id: string;
  art: "ABGABE" | "PRUEFUNG";
  titel: string;
  termin: string | null;
  /** Tage bis zum Termin in Berlin; negativ, wenn vorbei */
  nochTage: number | null;
  gewichtung: number | null;
  note: number | null;
  erledigt: boolean;
};

/** Übersicht oben auf der Fach-Seite (Konzept 7.5): Abgaben und Prüfungen des Fachs, offene nach Termin, dann erledigte. */
export function fachUebersicht(aufgaben: readonly Aufgabe[], noten: readonly NotenEintrag[], fachId: string, jetzt: Date) {
  const zeilen: UebersichtZeile[] = aufgaben
    .filter((a) => a.fachId === fachId && !a.istUnteraufgabe && (a.art === "ABGABE" || a.art === "PRUEFUNG"))
    .map((a) => ({
      schluessel: `${a.quelle}-${a.id}`,
      quelle: a.quelle,
      id: a.id,
      art: a.art as "ABGABE" | "PRUEFUNG",
      titel: a.titel,
      termin: a.fertigBis,
      nochTage: a.fertigBis ? berlinTageZwischen(jetzt, new Date(a.fertigBis)) : null,
      gewichtung: a.gewichtung,
      note: a.note,
      erledigt: a.erledigt,
    }))
    .sort((x, y) => Number(x.erledigt) - Number(y.erledigt) || (x.termin ?? "9999").localeCompare(y.termin ?? "9999"));
  const imFach = noten.filter((n) => n.fach_id === fachId);
  return { zeilen, schnitt: gewichteterSchnitt(imFach), offen: offeneGewichtung(imFach.map((n) => n.gewicht)) };
}

/** Nächste offene Abgabe oder Prüfung für die Countdown-Karte; vorbei zählt nicht. */
export function naechsteAbgabeOderPruefung(aufgaben: readonly Aufgabe[], jetzt: Date): Aufgabe | null {
  return (
    aufgaben
      .filter((a) => !a.erledigt && !a.istUnteraufgabe && (a.art === "ABGABE" || a.art === "PRUEFUNG") && a.fertigBis && Date.parse(a.fertigBis) >= jetzt.getTime())
      .sort((a, b) => Date.parse(a.fertigBis as string) - Date.parse(b.fertigBis as string))[0] ?? null
  );
}
