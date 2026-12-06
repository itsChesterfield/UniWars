/**
 * Abschluss einer Lernrunde (Aufgabe 17, Schritt 6, Peak-End): was sich durch die Runde verändert hat.
 * Rein und mit fester Uhr testbar; nur echte Zahlen aus den Karten, nichts geschätzt.
 */
import { reife } from "./wiederholung.ts";
import { berlinDatum, berlinTageZwischen, berlinUhrzeit } from "../zeit.ts";

type Stand = { id: string; intervall_tage: number; zuletzt_gelernt: string | null; naechste_abfrage: string };

const MONATE = ["Jan.", "Feb.", "März", "Apr.", "Mai", "Juni", "Juli", "Aug.", "Sep.", "Okt.", "Nov.", "Dez."];
const TAGE = ["So", "Mo", "Di", "Mi", "Do", "Fr", "Sa"];

/** Anteil der Karten, die sitzen, in ganzen Prozent */
export function sitztAnteil(karten: Stand[]): number {
  if (karten.length === 0) return 0;
  return Math.round((karten.filter((k) => reife(k) === "sicher").length / karten.length) * 100);
}

/** „heute 18:20“, „morgen“, „Mo 7. Dez.“ */
export function wiederholText(iso: string, jetzt: Date): string {
  const d = new Date(iso);
  const tage = berlinTageZwischen(jetzt, d);
  if (tage <= 0) return `heute ${berlinUhrzeit(d)}`;
  if (tage === 1) return "morgen";
  const [, m, t] = berlinDatum(d).split("-").map(Number);
  const wt = TAGE[new Date(`${berlinDatum(d)}T12:00:00Z`).getUTCDay()];
  return `${wt} ${t}. ${MONATE[m - 1]}`;
}

export type RundenEnde = {
  vorher: number;
  nachher: number;
  /** Früheste nächste Wiederholung einer Karte aus dieser Runde */
  naechste: string | null;
  /** Karten der Stapel, die bis morgen Abend fällig sind */
  morgen: number;
};

/**
 * @param vorher alle Karten der berührten Stapel vor der Runde
 * @param nachher dieselben Karten mit dem Stand nach der Runde
 * @param gelernt Ids der Karten, die in der Runde bewertet wurden
 */
export function rundenEnde(vorher: Stand[], nachher: Stand[], gelernt: Set<string>, jetzt: Date): RundenEnde {
  const naechste = nachher
    .filter((k) => gelernt.has(k.id))
    .map((k) => k.naechste_abfrage)
    .sort()[0] ?? null;
  const morgen = nachher.filter((k) => berlinTageZwischen(jetzt, new Date(k.naechste_abfrage)) <= 1).length;
  return { vorher: sitztAnteil(vorher), nachher: sitztAnteil(nachher), naechste, morgen };
}
