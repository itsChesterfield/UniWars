/**
 * Dringlichkeit einer Aufgabe (Konzept Abschnitt 5). Je höher der Wert, desto weiter oben.
 * Keine individuellen Werte: alle Nutzer rechnen mit demselben festen Tagesmaß.
 * Reine Funktionen, getestet in dringlichkeit.test.ts.
 */
import type { Aufgabe } from "./aufgabe.ts";
import { berlinDatum, berlinMitternacht, berlinTageZwischen } from "./zeit.ts";

/** Tagesmaß K: so viele Stunden pro Tag rechnet die Formel für alle Aufgaben zusammen. */
export const TAGESMASS_STUNDEN = 3;
/** Ohne Zeitschätzung zählt jede offene Unteraufgabe so viele Stunden. */
export const STUNDEN_PRO_UNTERAUFGABE = 0.5;
/** Nähe und Gesamtlast schauen so viele Tage voraus. */
export const NAEHE_TAGE = 14;

const WICHTIGKEIT_PUNKTE = { NIEDRIG: 0, MITTEL: 15, HOCH: 30 } as const;

export type DringlichkeitTeile = {
  zeitdruck: number;
  naehe: number;
  puffer: number;
  wichtigkeit: number;
  zeitraum: number;
  note: number;
  alter: number;
};

/** Restarbeit R in Stunden. */
export function restarbeitStunden(a: Aufgabe): number {
  const { gesamt, erledigt } = a.unteraufgaben;
  const offen = Math.max(0, gesamt - erledigt);
  if (a.zeitschaetzungMin !== null && a.zeitschaetzungMin > 0) {
    const offenerAnteil = gesamt > 0 ? offen / gesamt : 1;
    return (a.zeitschaetzungMin / 60) * offenerAnteil;
  }
  return offen * STUNDEN_PRO_UNTERAUFGABE;
}

/** Zieltermin für T: eigene Deadline, sonst echte Deadline, sonst Ende des Bearbeitungszeitraums. */
function zielZeitpunkt(a: Aufgabe): Date | null {
  if (a.selbstBis) return new Date(a.selbstBis);
  if (a.fertigBis) return new Date(a.fertigBis);
  if (a.bearbeitungBis) return berlinMitternacht(a.bearbeitungBis);
  return null;
}

/** Tage übrig T (Kalendertage in Berlin), mindestens 1. null ohne jedes Datum. */
export function tageUebrig(a: Aufgabe, jetzt: Date): number | null {
  const ziel = zielZeitpunkt(a);
  if (!ziel) return null;
  return Math.max(1, berlinTageZwischen(jetzt, ziel));
}

/** Tagesbedarf b = R ÷ T in Stunden pro Tag. Ohne Datum 0. */
export function tagesbedarf(a: Aufgabe, jetzt: Date): number {
  const t = tageUebrig(a, jetzt);
  if (t === null) return 0;
  return restarbeitStunden(a) / t;
}

function zeitraumLaeuft(a: Aufgabe, heute: string): boolean {
  if (!a.bearbeitungVon && !a.bearbeitungBis) return false;
  return (!a.bearbeitungVon || a.bearbeitungVon <= heute) && (!a.bearbeitungBis || heute <= a.bearbeitungBis);
}

function hatKeinDatum(a: Aufgabe): boolean {
  return !a.fertigBis && !a.selbstBis && !a.bearbeitungVon && !a.bearbeitungBis;
}

/**
 * Überlast ü = G ÷ K, mindestens 1. G ist die Summe der Tagesbedarfe aller offenen Aufgaben,
 * deren Bearbeitungszeitraum heute läuft oder deren Deadline in den nächsten 14 Tagen liegt.
 */
export function ueberlast(aufgaben: readonly Aufgabe[], jetzt: Date): number {
  const heute = berlinDatum(jetzt);
  let gesamt = 0;
  for (const a of aufgaben) {
    if (a.erledigt) continue;
    const ziel = a.selbstBis ?? a.fertigBis;
    const deadlineBald = ziel !== null && berlinTageZwischen(jetzt, new Date(ziel)) <= NAEHE_TAGE;
    if (zeitraumLaeuft(a, heute) || deadlineBald) gesamt += tagesbedarf(a, jetzt);
  }
  return Math.max(1, gesamt / TAGESMASS_STUNDEN);
}

/** Alle Teile einzeln, ungerundet. ueberlastWert kommt aus ueberlast(). */
export function dringlichkeitTeile(a: Aufgabe, jetzt: Date, ueberlastWert = 1): DringlichkeitTeile {
  const heute = berlinDatum(jetzt);
  const t = tageUebrig(a, jetzt);
  const b = tagesbedarf(a, jetzt);
  const ue = Math.max(1, ueberlastWert);

  const zeitdruck = 50 * Math.min(1, (b * ue) / TAGESMASS_STUNDEN);
  const naehe = t !== null && t <= NAEHE_TAGE ? 20 * (1 - t / NAEHE_TAGE) ** 2 : 0;

  const jetztMs = jetzt.getTime();
  const puffer =
    a.selbstBis && a.fertigBis && new Date(a.selbstBis).getTime() < jetztMs && new Date(a.fertigBis).getTime() > jetztMs ? 10 : 0;

  let zeitraum = 0;
  if (a.bearbeitungVon && heute < a.bearbeitungVon) zeitraum = -15;
  else if (zeitraumLaeuft(a, heute)) zeitraum = 10;

  const note = a.art === "AUFGABE" ? 0 : Math.max(5, 40 * ((a.gewichtung ?? 0) / 100));

  const alter = hatKeinDatum(a) ? Math.min(20, Math.max(0, berlinTageZwischen(new Date(a.erstelltAm), jetzt))) : 0;

  return { zeitdruck, naehe, puffer, wichtigkeit: WICHTIGKEIT_PUNKTE[a.wichtigkeit], zeitraum, note, alter };
}

/** Sortierwert = Summe aller Teile (ungerundet, keine Obergrenze). */
export function dringlichkeit(a: Aufgabe, jetzt: Date, ueberlastWert = 1): number {
  const t = dringlichkeitTeile(a, jetzt, ueberlastWert);
  return t.zeitdruck + t.naehe + t.puffer + t.wichtigkeit + t.zeitraum + t.note + t.alter;
}

/** Sortiert absteigend nach Dringlichkeit, die Überlast wird aus allen übergebenen Aufgaben berechnet. */
export function nachDringlichkeit<A extends Aufgabe>(aufgaben: readonly A[], jetzt: Date, alle: readonly Aufgabe[] = aufgaben): A[] {
  const ue = ueberlast(alle, jetzt);
  const werte = new Map(aufgaben.map((a) => [a, dringlichkeit(a, jetzt, ue)]));
  return [...aufgaben].sort((x, y) => (werte.get(y) ?? 0) - (werte.get(x) ?? 0) || x.titel.localeCompare(y.titel, "de"));
}
