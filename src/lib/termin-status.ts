/**
 * Status für Unterrichtsblöcke (FEA-130): Ort und Besonderheit eines Termins an einem Datum.
 * Regel pro Eigenschaft: Einzeltag vor Reihe. Reine Rechnung, getestet in termin-status.test.ts.
 */
import type { Enums } from "./supabase/types.ts";
import { wochenTage } from "./hub-texte.ts";

export type Ort = Enums<"veranstaltung_ort">;
export type Besonderheit = Enums<"termin_besonderheit">;

export type TerminStatus = {
  ort: Ort;
  besonderheit: Besonderheit;
  /** true, wenn ein Einzeltag für dieses Datum existiert */
  abweichend: boolean;
};

/** Die Reihe (Stundenplan-Eintrag). Ältere Daten ohne Spalten gelten als Präsenz ohne Besonderheit. */
export type StatusReihe = { id: string; ort?: Ort | null; besonderheit?: Besonderheit | null };
/** Ein Einzeltag. `null` heißt: Wert der Reihe. */
export type StatusAusnahme = { eintrag_id: string; datum: string; ort: Ort | null; besonderheit: Besonderheit | null };

const TAGE: Enums<"wochentag">[] = ["SO", "MO", "DI", "MI", "DO", "FR", "SA"];

export function wirksamerStatus(eintrag: StatusReihe, ausnahmen: readonly StatusAusnahme[], datum: string): TerminStatus {
  const reiheOrt = eintrag.ort ?? "PRAESENZ";
  const reiheBesonderheit = eintrag.besonderheit ?? "KEINE";
  const ausnahme = ausnahmen.find((a) => a.eintrag_id === eintrag.id && a.datum === datum);
  return {
    ort: ausnahme?.ort ?? reiheOrt,
    besonderheit: ausnahme?.besonderheit ?? reiheBesonderheit,
    abweichend: Boolean(ausnahme),
  };
}

/** Fällt das Datum (JJJJ-MM-TT) auf diesen Wochentag? Ungültige Daten: false. */
export function passtZumWochentag(datum: string, tag: Enums<"wochentag">): boolean {
  const treffer = /^(\d{4})-(\d{2})-(\d{2})$/.exec(datum);
  if (!treffer) return false;
  const [j, m, t] = treffer.slice(1).map(Number);
  const mittag = new Date(Date.UTC(j, m - 1, t, 12));
  if (mittag.getUTCFullYear() !== j || mittag.getUTCMonth() !== m - 1 || mittag.getUTCDate() !== t) return false;
  return TAGE[mittag.getUTCDay()] === tag;
}

/** Die Termine eines Wochentags ab dem Montag dieser Woche (Berlin), `wochen` Stück. */
export function kommendeDaten(tag: Enums<"wochentag">, jetzt: Date, wochen: number): string[] {
  const montag = wochenTage(jetzt)[0];
  const versatz = (TAGE.indexOf(tag) + 6) % 7;
  const start = Date.parse(`${montag}T12:00:00Z`) + versatz * 86_400_000;
  return Array.from({ length: Math.max(0, wochen) }, (_, i) => new Date(start + i * 7 * 86_400_000).toISOString().slice(0, 10));
}

/** Marken für die Anzeige: leer bei Präsenz ohne Besonderheit. */
export function statusMarken(status: TerminStatus | undefined): ("Online" | "Gastvortrag")[] {
  if (!status) return [];
  const marken: ("Online" | "Gastvortrag")[] = [];
  if (status.ort === "ONLINE") marken.push("Online");
  if (status.besonderheit === "GASTVORTRAG") marken.push("Gastvortrag");
  return marken;
}
