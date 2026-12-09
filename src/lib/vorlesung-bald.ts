/**
 * „Vorlesung beginnt bald“ (FEA-163, Paket 4): gemeinsamer Auslöser für das Banner (Paket 5, im Browser)
 * und die Push-Nachricht (Paket 6, auf dem Server). Reine Rechnung ohne Next.js und ohne `@/`-Pfade,
 * damit sie auch in einer Supabase Edge Function (Deno) läuft. Getestet in vorlesung-bald.test.ts.
 */
import type { Enums } from "./supabase/types.ts";
import { semesterStand, type SemesterTermine } from "./semester.ts";
import { wirksamerStatus, type StatusAusnahme, type StatusReihe } from "./termin-status.ts";
import { berlinDatum, berlinMitternacht, berlinUhrzeit } from "./zeit.ts";

/** Ein Stundenplan-Eintrag, soweit der Auslöser ihn braucht. */
export type BaldReihe = StatusReihe & {
  fach_id: string;
  tag: Enums<"wochentag">;
  start_zeit: string;
  raum?: string | null;
};

export type BaldVorlesung = {
  eintragId: string;
  fachId: string;
  /** Kalendertag in Berlin (JJJJ-MM-TT) */
  datum: string;
  beginn: Date;
  raum: string | null;
  ort: "PRAESENZ" | "ONLINE";
};

export type BaldRahmen = {
  /** Semesterzeiten. Fehlen sie (keine Hochschule), gilt jeder Tag als Vorlesungszeit. */
  semester?: SemesterTermine | null;
  /** Nur Einträge dieser Fächer. Fehlt die Liste, zählen alle. */
  aktiveFaecher?: readonly string[];
};

const TAGE: Enums<"wochentag">[] = ["SO", "MO", "DI", "MI", "DO", "FR", "SA"];
const MINUTE = 60_000;

const minuten = (hhmm: string) => {
  const [h, m] = hhmm.split(":").map(Number);
  return h * 60 + (m || 0);
};

/** Zeitpunkt einer Berliner Wanduhrzeit an einem Tag, auch an Tagen mit Zeitumstellung. */
export function berlinZeitpunkt(datum: string, hhmm: string): Date {
  const soll = minuten(hhmm);
  let t = berlinMitternacht(datum).getTime() + soll * MINUTE;
  // Nach einer Umstellung (2 auf 3 Uhr oder 3 auf 2 Uhr) liegt die Uhr eine Stunde daneben: nachziehen
  const ist = minuten(berlinUhrzeit(new Date(t)));
  if (ist !== soll && berlinDatum(new Date(t)) === datum) t += (soll - ist) * MINUTE;
  return new Date(t);
}

/** Wochentag eines Kalendertags (JJJJ-MM-TT). */
function wochentag(datum: string): Enums<"wochentag"> {
  return TAGE[new Date(`${datum}T12:00:00Z`).getUTCDay()];
}

/**
 * Vorlesungen, die von `jetzt` an innerhalb von `vorlaufMin` Minuten beginnen (Beginn genau jetzt oder genau
 * am Ende des Fensters zählt mit), sortiert nach Beginn. Ausfälle fehlen, der Ort berücksichtigt Einzeltage.
 * Nur in der Vorlesungszeit des Semesters und nur für aktive Fächer (siehe `rahmen`).
 */
export function naechsteVorlesungen(
  eintraege: readonly BaldReihe[],
  ausnahmen: readonly StatusAusnahme[],
  jetzt: Date,
  vorlaufMin = 5,
  rahmen: BaldRahmen = {},
): BaldVorlesung[] {
  const bis = jetzt.getTime() + Math.max(0, vorlaufMin) * MINUTE;
  // Heute und, falls das Fenster über Mitternacht reicht, der nächste Tag
  const tage = [...new Set([berlinDatum(jetzt), berlinDatum(new Date(bis))])];
  const aktiv = rahmen.aktiveFaecher ? new Set(rahmen.aktiveFaecher) : null;

  const treffer: BaldVorlesung[] = [];
  for (const datum of tage) {
    if (rahmen.semester && semesterStand(rahmen.semester, datum).phase !== "vorlesungen") continue;
    const tag = wochentag(datum);
    for (const e of eintraege) {
      if (e.tag !== tag || (aktiv && !aktiv.has(e.fach_id))) continue;
      const beginn = berlinZeitpunkt(datum, e.start_zeit);
      if (beginn.getTime() < jetzt.getTime() || beginn.getTime() > bis) continue;
      const status = wirksamerStatus(e, ausnahmen, datum);
      if (status.besonderheit === "AUSFALL") continue;
      treffer.push({ eintragId: e.id, fachId: e.fach_id, datum, beginn, raum: e.raum ?? null, ort: status.ort });
    }
  }
  return treffer.sort((a, b) => a.beginn.getTime() - b.beginn.getTime());
}
