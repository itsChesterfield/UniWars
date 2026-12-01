/**
 * Noten „Rechner an der Note“ (Aufgabe 14): offene Teilnoten bekommen eine Annahme per Regler,
 * die Gesamtnote rechnet live mit. Nichts davon wird gespeichert. Reine Funktionen, getestet.
 */
import { abschneiden, gesamtnote, type NotenEintrag } from "./noten.ts";

export type NoteMitId = NotenEintrag & { id: string };

/** Ziele, die man antippen kann */
export const ZIELE = [1.3, 1.7, 2.0, 2.5, 3.0] as const;

/** Startwert für eine Annahme: die Note des Moduls, sonst die Gesamtnote, sonst 2,0 (auf 0,1 gerundet, 1 bis 4) */
export function startAnnahme(modul: number | null | undefined, gesamt: number | null | undefined): number {
  const x = modul ?? gesamt ?? 2;
  return Math.min(4, Math.max(1, Math.round(x * 10) / 10));
}

/** Gesamtnote, wenn offene Noten die angenommenen Werte bekommen */
export function mitAnnahmen(noten: readonly NoteMitId[], annahmen: Record<string, number>, ectsVon: (fachId: string) => number | null | undefined): number | null {
  const liste = noten.map((n) => (n.wert === null && annahmen[n.id] !== undefined ? { ...n, wert: annahmen[n.id] } : n));
  return gesamtnote(liste, ectsVon).wert;
}

/**
 * Schlechteste Note in `id`, mit der das Ziel (abgeschnitten) noch gehalten wird; die anderen Annahmen bleiben.
 * „sicher“: auch eine 4,0 reicht; „unmoeglich“: selbst eine 1,0 reicht nicht.
 */
export function hoechstens(
  noten: readonly NoteMitId[],
  annahmen: Record<string, number>,
  id: string,
  ziel: number,
  ectsVon: (fachId: string) => number | null | undefined,
): { art: "note"; wert: number } | { art: "sicher" } | { art: "unmoeglich" } {
  const haelt = (v: number) => {
    const g = mitAnnahmen(noten, { ...annahmen, [id]: v }, ectsVon);
    return g !== null && g <= ziel + 1e-9;
  };
  if (haelt(4)) return { art: "sicher" };
  if (!haelt(1)) return { art: "unmoeglich" };
  let beste = 1;
  for (let z = 10; z <= 40; z++) {
    const v = z / 10;
    if (haelt(v)) beste = v;
    else break;
  }
  return { art: "note", wert: abschneiden(beste) };
}

/** Lage auf der Skala 1,0 (links) bis 4,0 (rechts) als Anteil 0 bis 1 */
export function skalaLage(note: number | null): number {
  if (note === null) return 0;
  return (Math.min(4, Math.max(1, note)) - 1) / 3;
}
