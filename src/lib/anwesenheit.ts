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

// ---------------------------------------------------------------------------
// Paket 3: Anzeige (Fach-Dialog, Kalender, Frage nach der Vorlesung)
// ---------------------------------------------------------------------------

export type ErfassungMitEintrag = Erfassung & { eintrag_id: string };
export type AnwesenheitStand = "da" | "gefehlt" | "offen";
export type AnwesenheitTermin = { eintragId: string; datum: string };

/**
 * Ab wann gezählt wird: ab der ersten Erfassung (sonst ab heute), nie vor Semesterbeginn.
 * So erscheinen nicht alle Wochen seit Semesterbeginn als offen, nur weil die Erfassung später dazukam.
 */
export function anwesenheitAb(semesterBeginn: string | null, erfassteDaten: string[], heute: string): string {
  const frueheste = erfassteDaten.reduce((a, b) => (b < a ? b : a), heute);
  return semesterBeginn && semesterBeginn > frueheste ? semesterBeginn : frueheste;
}

/** Stand eines Termins: da, gefehlt oder noch offen. */
export function anwesenheitStand(eintragId: string, datum: string, erfasst: readonly ErfassungMitEintrag[]): AnwesenheitStand {
  const e = erfasst.find((x) => x.eintrag_id === eintragId && x.datum === datum);
  return !e ? "offen" : e.da ? "da" : "gefehlt";
}

/** Anwesenheit eines Fachs über alle seine Einträge. Verpasste und offene Termine, neueste zuerst. */
export function fachAnwesenheit(
  eintraege: readonly AnwesenheitReihe[],
  ausnahmen: readonly StatusAusnahme[],
  erfasst: readonly ErfassungMitEintrag[],
  von: string,
  jetzt: Date,
): { da: number; gesamt: number; verpasst: AnwesenheitTermin[]; offen: AnwesenheitTermin[] } {
  let da = 0;
  let gesamt = 0;
  const verpasst: AnwesenheitTermin[] = [];
  const offen: AnwesenheitTermin[] = [];
  for (const eintrag of eintraege) {
    const termine = vergangeneTermine(eintrag, ausnahmen, von, jetzt);
    const eigene = erfasst.filter((e) => e.eintrag_id === eintrag.id);
    const quote = anwesenheitsQuote(termine, eigene);
    da += quote.da;
    gesamt += quote.gesamt;
    offen.push(...quote.offen.map((datum) => ({ eintragId: eintrag.id, datum })));
    verpasst.push(...termine.filter((datum) => anwesenheitStand(eintrag.id, datum, eigene) === "gefehlt").map((datum) => ({ eintragId: eintrag.id, datum })));
  }
  const neuesteZuerst = (a: AnwesenheitTermin, b: AnwesenheitTermin) => b.datum.localeCompare(a.datum);
  return { da, gesamt, verpasst: verpasst.sort(neuesteZuerst), offen: offen.sort(neuesteZuerst) };
}

/** Noch erlaubte Fehltermine bei Anwesenheitspflicht, sonst null. */
export function erlaubteFehltermine(maxFehltage: number | null, genutzt: number): number | null {
  return maxFehltage == null ? null : Math.max(0, maxFehltage - genutzt);
}

/**
 * Für die Frage nach der Vorlesung: der zuletzt beendete Termin von heute, der weder ausgefallen
 * noch beantwortet noch übersprungen ist. Schlüssel für übersprungene: `eintragId:datum`.
 */
export function offeneFrage(
  eintraege: readonly AnwesenheitReihe[],
  ausnahmen: readonly StatusAusnahme[],
  erfasst: readonly ErfassungMitEintrag[],
  jetzt: Date,
  uebersprungen: readonly string[] = [],
): AnwesenheitTermin | null {
  const heute = berlinDatum(jetzt);
  const kandidaten = eintraege
    .filter((e) => vergangeneTermine(e, ausnahmen, heute, jetzt).length > 0)
    .filter((e) => anwesenheitStand(e.id, heute, erfasst) === "offen" && !uebersprungen.includes(`${e.id}:${heute}`))
    .sort((a, b) => b.end_zeit.localeCompare(a.end_zeit));
  return kandidaten[0] ? { eintragId: kandidaten[0].id, datum: heute } : null;
}
