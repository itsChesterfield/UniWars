/**
 * Anwesenheit pro Vorlesung (FEA-163, Paket 2). Reine Rechnung, getestet in anwesenheit.test.ts.
 * Fehltage am Fach = erfasste Fehltermine + manuelle Korrektur, nie unter 0.
 */
import type { Enums } from "./supabase/types.ts";
import { passtZumWochentag, wirksamerStatus, type StatusAusnahme, type StatusReihe } from "./termin-status.ts";
import { berlinDatum, berlinUhrzeit } from "./zeit.ts";

export type Erfassung = { datum: string; da: boolean };

/** Ein Stundenplan-Eintrag, soweit die Rechnung ihn braucht. */
export type AnwesenheitReihe = StatusReihe & { tag: Enums<"wochentag">; end_zeit: string };

const TAG_MS = 86_400_000;
/** Obergrenze, damit ein falsches Startdatum keine Endlosliste erzeugt (gut zwei Semester). */
const MAX_WOCHEN = 60;

/** Anwesenheit über die angegebenen Termine: da, gesamt und die noch nicht beantworteten Termine. */
export function anwesenheitsQuote(termine: string[], erfasst: Erfassung[]): { da: number; gesamt: number; offen: string[] } {
  const stand = new Map(erfasst.map((e) => [e.datum, e.da]));
  const eindeutig = [...new Set(termine)];
  return {
    da: eindeutig.filter((datum) => stand.get(datum) === true).length,
    gesamt: eindeutig.length,
    offen: eindeutig.filter((datum) => !stand.has(datum)),
  };
}

/** Fehltage eines Fachs: Anzahl „nicht da“ plus Korrektur, nie unter 0. */
export function fehltage(erfasst: { da: boolean }[], korrektur: number): number {
  return Math.max(0, erfasst.filter((e) => !e.da).length + korrektur);
}

/**
 * Korrektur nach +/− im Fortschritt: Der Zähler soll danach `aktuell + delta` zeigen (nie unter 0),
 * die erfassten Fehltermine bleiben, also wandert der Unterschied in die Korrektur.
 */
export function korrekturNachAenderung(aktuell: number, delta: number, erfassteFehltermine: number): number {
  return Math.max(0, aktuell + delta) - erfassteFehltermine;
}

/** Ist der Termin an diesem Datum schon vorbei (Ende erreicht, Berliner Zeit)? */
export function terminVorbei(datum: string, endZeit: string, jetzt: Date): boolean {
  const heute = berlinDatum(jetzt);
  if (datum !== heute) return datum < heute;
  return endZeit.slice(0, 5) <= berlinUhrzeit(jetzt);
}

/**
 * Vergangene Termine einer Reihe ab `von` (JJJJ-MM-TT, einschließlich), ohne Ausfälle.
 * Grundlage für `anwesenheitsQuote`. Höchstens die letzten 60 Wochen.
 */
export function vergangeneTermine(
  eintrag: AnwesenheitReihe,
  ausnahmen: readonly StatusAusnahme[],
  von: string,
  jetzt: Date,
): string[] {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(von)) return [];
  const heute = Date.parse(`${berlinDatum(jetzt)}T12:00:00Z`);
  let tag = Math.max(Date.parse(`${von}T12:00:00Z`), heute - MAX_WOCHEN * 7 * TAG_MS);
  if (Number.isNaN(tag)) return [];
  for (let i = 0; i < 7 && !passtZumWochentag(isoTag(tag), eintrag.tag); i++) tag += TAG_MS;

  const termine: string[] = [];
  for (; tag <= heute; tag += 7 * TAG_MS) {
    const datum = isoTag(tag);
    if (!passtZumWochentag(datum, eintrag.tag) || !terminVorbei(datum, eintrag.end_zeit, jetzt)) continue;
    if (wirksamerStatus(eintrag, ausnahmen, datum).besonderheit === "AUSFALL") continue;
    termine.push(datum);
  }
  return termine;
}

function isoTag(ms: number): string {
  return new Date(ms).toISOString().slice(0, 10);
}
