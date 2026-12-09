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
/** Ein Einzeltag. `null` heißt: Wert der Reihe. Uhrzeiten nur bei verschobenen Terminen (FEA-163). */
export type StatusAusnahme = {
  eintrag_id: string;
  datum: string;
  ort: Ort | null;
  besonderheit: Besonderheit | null;
  start_zeit?: string | null;
  end_zeit?: string | null;
  /** Findet an diesem Tag statt statt an `datum` (FEA-163) */
  datum_neu?: string | null;
};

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

/**
 * Welche Termine an einem Tag stattfinden (FEA-163): die Reihe dieses Wochentags ohne die, die auf
 * einen anderen Tag verschoben sind, plus die, die von einem anderen Tag hierher verschoben sind.
 * `ursprung` ist das Datum des Termins in der Reihe (für Status, Anwesenheit und Verschieben).
 */
export function termineAmTag<T extends { id: string; tag: string }>(
  eintraege: readonly T[],
  ausnahmen: readonly StatusAusnahme[],
  datum: string,
): { eintrag: T; ursprung: string }[] {
  const wegVerschoben = (e: T) => ausnahmen.some((a) => a.eintrag_id === e.id && a.datum === datum && a.datum_neu && a.datum_neu !== datum);
  const regulaer = eintraege.filter((e) => passtZumWochentag(datum, e.tag as Enums<"wochentag">) && !wegVerschoben(e)).map((eintrag) => ({ eintrag, ursprung: datum }));
  const hergeholt = ausnahmen
    .filter((a) => a.datum_neu === datum && a.datum !== datum)
    .flatMap((a) => {
      const eintrag = eintraege.find((e) => e.id === a.eintrag_id && passtZumWochentag(a.datum, e.tag as Enums<"wochentag">));
      return eintrag ? [{ eintrag, ursprung: a.datum }] : [];
    });
  return [...regulaer, ...hergeholt];
}

/** Uhrzeit an einem Datum: verschobener Einzeltag vor Reihe (FEA-163). Zeiten als „HH:MM“ oder „HH:MM:SS“. */
export function wirksameZeit(
  eintrag: { id: string; start_zeit: string; end_zeit: string },
  ausnahmen: readonly StatusAusnahme[],
  datum: string,
): { start: string; ende: string; verschoben: boolean } {
  const a = ausnahmen.find((x) => x.eintrag_id === eintrag.id && x.datum === datum);
  if (a?.start_zeit && a.end_zeit) return { start: a.start_zeit, ende: a.end_zeit, verschoben: true };
  return { start: eintrag.start_zeit, ende: eintrag.end_zeit, verschoben: false };
}

const minuten = (hhmm: string): number | null => {
  const t = /^(\d{2}):(\d{2})(?::\d{2})?$/.exec(hhmm);
  if (!t) return null;
  const [h, m] = [Number(t[1]), Number(t[2])];
  return h < 24 && m < 60 ? h * 60 + m : null;
};
const uhrzeit = (min: number) => `${String(Math.floor(min / 60)).padStart(2, "0")}:${String(min % 60).padStart(2, "0")}`;

/**
 * Neue Uhrzeit für einen verschobenen Termin: gleiche Dauer wie die Reihe, ab `neuerStart`.
 * null, wenn die Eingabe ungültig ist oder der Termin über Mitternacht hinaus ginge.
 */
export function verschobeneZeit(reiheStart: string, reiheEnde: string, neuerStart: string): { start: string; ende: string } | null {
  const a = minuten(reiheStart);
  const b = minuten(reiheEnde);
  const n = minuten(neuerStart);
  if (a === null || b === null || n === null || b <= a) return null;
  const ende = n + (b - a);
  if (ende > 23 * 60 + 59) return null;
  return { start: uhrzeit(n), ende: uhrzeit(ende) };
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
