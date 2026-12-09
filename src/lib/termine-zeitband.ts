/**
 * Termine „Woche als Zeitband“ (Aufgabe 14): fünf Werktage ab heute, 8 bis 20 Uhr, goldene Jetzt-Linie.
 * Reine Rechnung, getestet in termine-zeitband.test.ts.
 */
import { woche, type Wochentag } from "./hub-buehne.ts";

export const ZEITBAND = { von: 8, bis: 20 } as const;

type Quelle = Parameters<typeof woche>[0];

const werktag = (t: Wochentag) => t.kurz !== "Sa" && t.kurz !== "So";

/** Immer Montag bis Freitag: die laufende Woche, am Wochenende schon die nächste */
export function fuenfWerktage(d: Quelle, jetzt: Date): Wochentag[] {
  const diese = woche(d, jetzt);
  const heute = diese.find((t) => t.heute);
  if (heute && !werktag(heute)) return woche(d, new Date(jetzt.getTime() + 7 * 86_400_000)).filter(werktag);
  return diese.filter(werktag);
}

/**
 * Prüfungsphase (FEA-163): Nach dem letzten Vorlesungstag fallen Vorlesungen aus der Woche,
 * Prüfungen und Fristen bleiben. Ohne bekanntes Vorlesungsende bleibt alles, wie es ist.
 */
export function ohneVorlesungenNach(tage: Wochentag[], vorlesungEnde: string | null | undefined): Wochentag[] {
  if (!vorlesungEnde) return tage;
  return tage.map((t) => (t.datum > vorlesungEnde ? { ...t, ereignisse: t.ereignisse.filter((e) => e.art !== "stunde") } : t));
}

/** Lage im Band in Prozent: oben und Höhe (mindestens 6 %, damit kurze Fristen lesbar bleiben) */
export function bandOben(von: number, bis: number): { oben: number; hoehe: number } {
  const span = ZEITBAND.bis - ZEITBAND.von;
  const a = Math.max(ZEITBAND.von, Math.min(ZEITBAND.bis - 0.5, von));
  const b = Math.max(a, Math.min(ZEITBAND.bis, bis));
  const oben = ((a - ZEITBAND.von) / span) * 100;
  const hoehe = Math.max(6, ((b - a) / span) * 100);
  return { oben: Math.round(Math.min(oben, 100 - hoehe) * 100) / 100, hoehe: Math.round(hoehe * 100) / 100 };
}

/** Lage der Jetzt-Linie (0 bis 1) oder null außerhalb von 8 bis 20 Uhr */
export function jetztImBand(stunde: number): number | null {
  if (stunde < ZEITBAND.von || stunde > ZEITBAND.bis) return null;
  return (stunde - ZEITBAND.von) / (ZEITBAND.bis - ZEITBAND.von);
}

/** „10:00 bis 11:30“ aus Kommastunden */
export function zeitSpanne(von: number, bis: number): string {
  const z = (h: number) => `${String(Math.floor(h)).padStart(2, "0")}:${String(Math.round((h % 1) * 60)).padStart(2, "0")}`;
  return `${z(von)} bis ${z(bis)}`;
}
