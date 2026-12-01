/**
 * Transkription „wichtige Stellen beim Zuhören markieren“ (Aufgabe 14). Während der Aufnahme setzt „Wichtig“
 * eine Marke (Sekunden seit Beginn). Nach dem Umwandeln springt die Marke an den passenden Absatz.
 * Bis die Datenbank Marken speichert (Max), liegen sie im Browser. Reine Funktionen, getestet.
 */
import { TEIL_SEKUNDEN, type Absatz } from "./transkript.ts";

export const MARKEN_PREFIX = "universe-tra-marken-";

/** Sekunden seit Beginn in Teil (ab 1) und Sekunde im Teil; Aufnahmen werden alle 10 Minuten geteilt */
export function markeImTeil(sekunden: number): { teil: number; sekunde: number } {
  const s = Math.max(0, sekunden);
  return { teil: Math.floor(s / TEIL_SEKUNDEN) + 1, sekunde: s % TEIL_SEKUNDEN };
}

/** Index des Absatzes, in dem die Marke liegt (letzter Absatz im Teil, der davor beginnt), sonst -1 */
export function absatzFuerMarke(absaetze: readonly Pick<Absatz, "teil" | "start">[], sekunden: number): number {
  const { teil, sekunde } = markeImTeil(sekunden);
  let treffer = -1;
  absaetze.forEach((a, i) => {
    if (a.teil === teil && a.start !== null && a.start <= sekunde + 0.5) treffer = i;
  });
  if (treffer === -1) treffer = absaetze.findIndex((a) => a.teil === teil);
  return treffer;
}

export function markenLesen(roh: string | null): number[] {
  if (!roh) return [];
  try {
    const l: unknown = JSON.parse(roh);
    return Array.isArray(l) ? l.filter((x): x is number => typeof x === "number" && Number.isFinite(x) && x >= 0).slice(0, 200) : [];
  } catch {
    return [];
  }
}

/** Die letzten n Pegel für die Wellenform, älteste zuerst */
export function wellePlus(welle: readonly number[], pegel: number, n = 48): number[] {
  return [...welle, Math.max(0, Math.min(1, pegel))].slice(-n);
}
