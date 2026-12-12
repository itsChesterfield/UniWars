/**
 * Regeln für die Ansichten unter „Aufgaben“ (Inbox, Überfällig, Erledigt).
 * Reine Funktionen, Kalendertage immer in Europe/Berlin. Getestet in aufgabe-regeln.test.ts.
 */
import type { Aufgabe } from "./aufgabe.ts";
import { berlinDatum, berlinMitternacht, berlinTageZwischen } from "./zeit.ts";

/** Nach so vielen Tagen über der Deadline wandert eine Aufgabe in „Überfällig“. */
export const UEBERFAELLIG_NACH_TAGEN = 2;

/** Aufgaben, die in einer Liste erscheinen: offen und nicht unter einer anderen Aufgabe. */
export function istOffen(a: Aufgabe): boolean {
  return !a.erledigt && !a.istUnteraufgabe;
}

/**
 * Inbox: offene Aufgabe (Art AUFGABE), der ein Fach oder ein Endpunkt („Fertig bis“) fehlt.
 * Überfällige Aufgaben, Abgaben und Prüfungen haben eigene Ordner.
 */
export function istInInbox(a: Aufgabe, jetzt: Date): boolean {
  return istOffen(a) && a.art === "AUFGABE" && (a.fachId === null || a.fertigBis === null) && !istUeberfaellig(a, jetzt);
}

/**
 * Überfällig: mehr als 2 Tage nach der echten Deadline.
 * Ohne Deadline: mehr als 2 Tage nach dem Ende des Bearbeitungszeitraums.
 */
export function istUeberfaellig(a: Aufgabe, jetzt: Date): boolean {
  if (!istOffen(a)) return false;
  if (a.fertigBis) return berlinTageZwischen(new Date(a.fertigBis), jetzt) > UEBERFAELLIG_NACH_TAGEN;
  if (a.bearbeitungBis) return berlinTageZwischen(berlinMitternacht(a.bearbeitungBis), jetzt) > UEBERFAELLIG_NACH_TAGEN;
  return false;
}

/** Der Bearbeitungszeitraum ist vorbei (für „Neu planen“). */
export function zeitraumAbgelaufen(a: Aufgabe, jetzt: Date): boolean {
  return istOffen(a) && a.bearbeitungBis !== null && a.bearbeitungBis < berlinDatum(jetzt);
}

/** Montag 00:00 Uhr (Berlin) der Woche, in der jetzt liegt. */
export function wochenMontag(jetzt: Date): Date {
  const heute = berlinDatum(jetzt);
  const [j, m, t] = heute.split("-").map(Number);
  const wochentag = new Date(Date.UTC(j, m - 1, t)).getUTCDay(); // 0 = Sonntag
  const zurueck = (wochentag + 6) % 7;
  return berlinMitternacht(heute, -zurueck);
}

/** Erledigt in der laufenden Woche (Montag bis Sonntag, Berlin). Ab Montag ist die Ansicht wieder leer. */
export function erledigtDieseWoche(a: Aufgabe, jetzt: Date): boolean {
  if (!a.erledigt || a.istUnteraufgabe || !a.erledigtAm) return false;
  const montag = wochenMontag(jetzt);
  const naechsterMontag = berlinMitternacht(berlinDatum(montag), 7);
  const zeit = new Date(a.erledigtAm).getTime();
  return zeit >= montag.getTime() && zeit < naechsterMontag.getTime();
}

/** Abgabe oder Prüfung, deren Termin in den nächsten 14 Tagen liegt (für den festen Block oben). */
export function istAbgabeOderPruefungBald(a: Aufgabe, jetzt: Date, tage = 14): boolean {
  if (!istOffen(a) || a.art === "AUFGABE" || !a.fertigBis) return false;
  if (istUeberfaellig(a, jetzt)) return false;
  return berlinTageZwischen(jetzt, new Date(a.fertigBis)) <= tage;
}
