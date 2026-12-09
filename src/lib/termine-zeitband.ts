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

const datumKurz = (iso: string) =>
  new Intl.DateTimeFormat("de-DE", { day: "numeric", month: "long", timeZone: "UTC" }).format(new Date(`${iso}T12:00:00Z`));

/**
 * Satz über der Woche, wenn Vorlesungen ausgeblendet sind (FEA-163 Paket 9), sonst null.
 * `daten`: die gezeigten Tage (JJJJ-MM-TT, aufsteigend).
 */
export function pruefungsHinweis(daten: readonly string[], vorlesungEnde: string | null | undefined, pruefungEnde: string | null | undefined): string | null {
  if (!vorlesungEnde || daten.length === 0 || daten[daten.length - 1] <= vorlesungEnde) return null;
  if (daten[0] <= vorlesungEnde) return `Die Vorlesungen enden am ${datumKurz(vorlesungEnde)}. Danach zeigt die Woche nur Prüfungen und Fristen.`;
  if (pruefungEnde && daten[0] <= pruefungEnde) return `Prüfungsphase bis ${datumKurz(pruefungEnde)}. Vorlesungen sind ausgeblendet.`;
  return "Vorlesungsfreie Zeit. Vorlesungen sind ausgeblendet.";
}

/** Warnung, wenn mit Anwesenheitspflicht höchstens noch ein Fehltermin bleibt, sonst null */
export function fehltageWarnung(fach: { anwesenheitspflicht: boolean; max_fehltage: number | null; fehltage_genutzt: number }): string | null {
  if (!fach.anwesenheitspflicht || fach.max_fehltage == null) return null;
  const rest = Math.max(0, fach.max_fehltage - fach.fehltage_genutzt);
  if (rest > 1) return null;
  return rest === 0 ? "Keine Fehltermine mehr übrig. Beim nächsten Fehlen ist die Anwesenheitspflicht verletzt." : "Nur noch ein Fehltermin übrig.";
}

/** Link zur Kartensuche für einen Raum, ergänzt um Hochschule und Ort */
export function kartenLink(raum: string, zusatz: string | null | undefined): string {
  const suche = [raum.trim(), zusatz?.trim()].filter(Boolean).join(", ");
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(suche)}`;
}

/** Neuer Beginn beim Ziehen: um `deltaStunden` verschoben, auf 15 Minuten gerundet, innerhalb von 0 bis 23:45 */
export function gezogenerStart(von: number, deltaStunden: number): string {
  const min = Math.min(23 * 60 + 45, Math.max(0, Math.round(((von + deltaStunden) * 60) / 15) * 15));
  return `${String(Math.floor(min / 60)).padStart(2, "0")}:${String(min % 60).padStart(2, "0")}`;
}
