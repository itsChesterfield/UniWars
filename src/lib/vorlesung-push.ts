/**
 * FEA-163 (Paket 4): Welche Erinnerungen gehen in diesem Lauf raus? Reine Rechnung, ohne `@/`-Pfade,
 * damit die Edge Function `vorlesung-push` (Deno) sie direkt importiert. Getestet in vorlesung-push.test.ts.
 */
import { naechsteVorlesungen, type BaldReihe } from "./vorlesung-bald.ts";
import { vorlesungNachricht, type PushNachricht } from "./push.ts";
import type { SemesterTermine } from "./semester.ts";
import type { StatusAusnahme } from "./termin-status.ts";

/** So viele Minuten vor Beginn kommt die Erinnerung (fester Wert, nichts Individuelles) */
export const PUSH_VORLAUF_MIN = 5;

export type PushFach = { id: string; name: string; aktiv: boolean; vorlesungsmodus_fragen: boolean };

export type FaelligerPush = { eintragId: string; datum: string; nachricht: PushNachricht };

/**
 * Erinnerungen eines Nutzers für diesen Lauf: Vorlesungen, die in höchstens fünf Minuten beginnen.
 * Kein Push bei Ausfall, in der vorlesungsfreien Zeit (nur mit Semesterzeiten), für archivierte Fächer
 * und für Fächer mit „nicht mehr fragen“ (`vorlesungsmodus_fragen = false`).
 * Doppelte Nachrichten verhindert die Tabelle `push_gesendet`, nicht diese Funktion.
 */
export function faelligePushes(
  d: { eintraege: readonly BaldReihe[]; ausnahmen: readonly StatusAusnahme[]; faecher: readonly PushFach[]; semester: SemesterTermine | null },
  jetzt: Date,
): FaelligerPush[] {
  const erlaubt = d.faecher.filter((f) => f.aktiv && f.vorlesungsmodus_fragen);
  if (!erlaubt.length) return [];
  const namen = new Map(erlaubt.map((f) => [f.id, f.name]));
  const bald = naechsteVorlesungen(d.eintraege, d.ausnahmen, jetzt, PUSH_VORLAUF_MIN, {
    semester: d.semester,
    aktiveFaecher: [...namen.keys()],
  });
  return bald.map((v) => ({
    eintragId: v.eintragId,
    datum: v.datum,
    nachricht: vorlesungNachricht({
      eintragId: v.eintragId,
      datum: v.datum,
      fach: namen.get(v.fachId) ?? "Vorlesung",
      minuten: (v.beginn.getTime() - jetzt.getTime()) / 60_000,
      raum: v.raum,
      online: v.ort === "ONLINE",
    }),
  }));
}

/** Antwort des Push-Dienstes, nach der ein Abo nicht mehr gilt und gelöscht wird */
export function aboAbgelaufen(status: number): boolean {
  return status === 404 || status === 410;
}
