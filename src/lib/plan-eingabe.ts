/**
 * FEA-139 (Paket 7): Strg+O legt Plan-Blöcke an. „morgen 14 Uhr Statistik lernen“ und „Freitag 10 bis 12 Hausarbeit“
 * werden ein Block in „Dein Tag“, mit Vorschlag für die passende offene Aufgabe. Rein und testbar (plan-eingabe.test.ts).
 */
import type { Erkannt } from "./eingabe.ts";
import { PLAN_STANDARD_MIN, istPlanbar, zeitAus } from "./tagesplan-bloecke.ts";

export type PlanEingabe = { datum: string; von: string; dauerMin: number; titel: string; fachId: string | null };
export type PlanAufgabe = { typ: "todo" | "deadline"; id: string; titel: string; fachId: string | null };

/**
 * Ein Plan-Block, wenn Tag und Uhrzeit dastehen, der Tag planbar ist (heute bis 14 Tage) und es keine Prüfung
 * oder kein Termin ist. Eine Abgabe mit Zeitspanne („10 bis 12“) ist Arbeitszeit daran, keine Frist.
 */
export function alsPlanBlock(e: Erkannt, jetzt: Date): PlanEingabe | null {
  if (!e.datum || e.von === null || !istPlanbar(e.datum, jetzt)) return null;
  const spanne = e.bis !== null && e.bis > e.von;
  if (!(e.art === "AUFGABE" || (e.art === "ABGABE" && spanne))) return null;
  const dauer = spanne ? e.bis! - e.von : e.dauer && !e.dauer.angenommen && e.dauer.minuten > 0 ? e.dauer.minuten : PLAN_STANDARD_MIN;
  const ende = Math.min(24 * 60 - 1, e.von + dauer);
  if (ende <= e.von) return null;
  return { datum: e.datum, von: zeitAus(e.von / 60), dauerMin: ende - e.von, titel: e.titel.slice(0, 200), fachId: e.fach?.id ?? null };
}

// Füllwörter zählen nicht als Treffer
const LEER = new Set(["lernen", "machen", "weiter", "weitermachen", "arbeiten", "schreiben", "lesen", "üben", "fertig", "noch", "für", "fuer", "eine", "einen", "der", "die", "das", "und", "mit"]);
const woerter = (t: string) =>
  t
    .toLocaleLowerCase("de-DE")
    .split(/[^\p{L}\p{N}]+/u)
    .filter((w) => w.length >= 4 && !LEER.has(w));

/** Passende offene Aufgabe zum Titel: geteilte Wörter (Wortanfang ab vier Buchstaben), gleiches Fach zählt mit. Sonst null. */
export function aufgabeVorschlagen(titel: string, fachId: string | null, aufgaben: readonly PlanAufgabe[]): PlanAufgabe | null {
  const eigene = woerter(titel);
  if (!eigene.length) return null;
  let beste: { a: PlanAufgabe; punkte: number } | null = null;
  for (const a of aufgaben) {
    const fremde = woerter(a.titel);
    const treffer = eigene.filter((w) => fremde.some((f) => f.startsWith(w) || w.startsWith(f))).length;
    if (!treffer) continue;
    const punkte = treffer * 2 + (fachId && a.fachId === fachId ? 1 : 0);
    if (!beste || punkte > beste.punkte) beste = { a, punkte };
  }
  return beste?.a ?? null;
}
