/**
 * Gewähltes Fach für den Fach-Filter, gültig bis der Tab geschlossen wird (sessionStorage).
 * Ein neuer Tab beginnt mit „Alle Fächer“, damit kein alter Filter unbemerkt Inhalte versteckt.
 */
const SCHLUESSEL = "universe.fach";

export function gemerktesFach(): string | null {
  try {
    return window.sessionStorage.getItem(SCHLUESSEL);
  } catch {
    return null;
  }
}

export function fachMerken(fachId: string | null) {
  try {
    if (fachId) window.sessionStorage.setItem(SCHLUESSEL, fachId);
    else window.sessionStorage.removeItem(SCHLUESSEL);
  } catch {
    // Speicher gesperrt (privater Modus): dann gilt die Wahl nur in diesem Bereich
  }
}
