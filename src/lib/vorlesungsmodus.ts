/**
 * Vorlesungsmodus-Banner (FEA-163, Paket 5): welche bald beginnende Vorlesung das Banner anbietet,
 * wie es sich erledigte Termine merkt und wohin „Ja“ führt. Reine Rechnung, getestet in vorlesungsmodus.test.ts.
 */
import type { BaldVorlesung } from "./vorlesung-bald.ts";
import { berlinUhrzeit } from "./zeit.ts";

/** Fragen bleiben pro Termin erledigt, auch nach dem Neuladen (Speicher im Browser). */
export const MODUS_ERLEDIGT_SCHLUESSEL = "uniwars-vorlesungsmodus-erledigt";

export function modusSchluessel(eintragId: string, datum: string): string {
  return `${eintragId}|${datum}`;
}

/**
 * Erste bald beginnende Vorlesung, für die das Banner fragen darf: Fach will gefragt werden
 * (`vorlesungsmodus_fragen`) und der Termin wurde noch nicht beantwortet oder weggeklickt.
 */
export function modusKandidat(
  bald: readonly BaldVorlesung[],
  fragenFaecher: ReadonlySet<string>,
  erledigt: readonly string[],
): BaldVorlesung | null {
  const fertig = new Set(erledigt);
  return bald.find((v) => fragenFaecher.has(v.fachId) && !fertig.has(modusSchluessel(v.eintragId, v.datum))) ?? null;
}

/** Gemerkte Termine ab gestern behalten, ältere fallen weg, damit der Speicher nicht wächst. */
export function erledigtAufraeumen(erledigt: readonly string[], gestern: string): string[] {
  return [...new Set(erledigt)].filter((s) => {
    const datum = s.split("|")[1] ?? "";
    return /^\d{4}-\d{2}-\d{2}$/.test(datum) && datum >= gestern;
  });
}

/** Gespeicherten Wert lesen, ohne bei kaputtem Inhalt abzustürzen. */
export function erledigtLesen(roh: string | null): string[] {
  if (!roh) return [];
  try {
    const wert: unknown = JSON.parse(roh);
    return Array.isArray(wert) ? wert.filter((x): x is string => typeof x === "string") : [];
  } catch {
    return [];
  }
}

export function modusFrage(fachName: string, beginn: Date): string {
  return `${fachName} beginnt um ${berlinUhrzeit(beginn)}. Vorlesungsmodus starten?`;
}

export function vorlesungsmodusPfad(eintragId: string, datum: string): string {
  return `/vorlesung/${encodeURIComponent(eintragId)}?datum=${encodeURIComponent(datum)}`;
}
