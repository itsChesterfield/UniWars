/**
 * Spur in der Seitenleiste (Aufgabe 16b, DESIGN.md Abschnitt 4): eine 2-px-Linie unter dem Symbol,
 * deren Länge zeigt, wie viel dort ansteht. Ersetzt Zahlen-Badges und Punkte. Reine Logik, getestet.
 */

/** Ab dieser Menge ist die Spur ganz voll. */
export const SPUR_VOLL = { karten: 50, fristen: 5, chat: 10 } as const;

/** Anteil 0 bis 1; etwas Anstehendes ist immer mindestens ein Fünftel lang, damit man es sieht. */
export function spurAnteil(anzahl: number, voll: number): number {
  if (!Number.isFinite(anzahl) || anzahl <= 0 || voll <= 0) return 0;
  return Math.min(1, Math.max(0.2, anzahl / voll));
}

/** Text für Screenreader, hinter dem Namen des Bereichs. */
export function spurText(art: keyof typeof SPUR_VOLL, anzahl: number): string {
  if (anzahl <= 0) return "";
  if (art === "karten") return anzahl === 1 ? "1 Karte fällig" : `${anzahl} Karten fällig`;
  if (art === "fristen") return anzahl === 1 ? "1 Frist in den nächsten 7 Tagen" : `${anzahl} Fristen in den nächsten 7 Tagen`;
  return anzahl === 1 ? "1 ungelesene Nachricht" : `${anzahl} ungelesene Nachrichten`;
}

/** Fokus-Timer: Anteil der schon gelaufenen Zeit (0, solange nichts läuft oder pausiert ist). */
export function timerAnteil(zustand: { laeuft: boolean; restMs: number; dauerMs: number } | null): number {
  if (!zustand || zustand.dauerMs <= 0) return 0;
  if (!zustand.laeuft && zustand.restMs === zustand.dauerMs) return 0;
  return Math.min(1, Math.max(0.05, 1 - zustand.restMs / zustand.dauerMs));
}
