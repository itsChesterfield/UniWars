/**
 * Aufgaben „abhaken mit Gewicht“ (Aufgabe 14): Wochenlinie mit Fristpunkten und Jetzt-Linie.
 * Reine Rechnung ohne Browser, getestet in aufgaben-woche.test.ts.
 */
export type Frist = { id: string; typ: "deadline" | "todo" | "pruefung"; titel: string; wann: string };
export type Punkt = Frist & { lage: number; art: "ueberfaellig" | "bald" | "still" };

const TAG = 86_400_000;

/** Beginn des Tages in Berlin als Zeitstempel (Mitternacht Ortszeit) */
export function tagesBeginn(jetzt: Date): number {
  const teile = new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Berlin", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", second: "2-digit", hour12: false }).formatToParts(jetzt);
  const w = (t: string) => Number(teile.find((p) => p.type === t)?.value ?? 0);
  const seitMitternacht = ((w("hour") % 24) * 3600 + w("minute") * 60 + w("second")) * 1000;
  return Math.floor(jetzt.getTime() / 1000) * 1000 - seitMitternacht;
}

/**
 * Punkte auf der Linie über sieben Tage ab heute. Lage 0 bis 1; Überfälliges klebt am linken Rand (Lage 0),
 * Fristen nach sieben Tagen fallen weg. Rot nur überfällig, Akzent unter 24 Stunden (wie lib/countdown.ts).
 */
export function wochenPunkte(fristen: readonly Frist[], jetzt: Date): { punkte: Punkt[]; jetztLage: number } {
  const start = tagesBeginn(jetzt);
  const ende = start + 7 * TAG;
  const t = jetzt.getTime();
  const punkte = fristen
    .map((f) => ({ f, zeit: new Date(f.wann).getTime() }))
    .filter(({ zeit }) => Number.isFinite(zeit) && zeit < ende)
    .map(({ f, zeit }) => ({
      ...f,
      lage: zeit < start ? 0 : (zeit - start) / (ende - start),
      art: (zeit < t ? "ueberfaellig" : zeit - t < TAG ? "bald" : "still") as Punkt["art"],
    }))
    .sort((a, b) => a.lage - b.lage);
  return { punkte, jetztLage: (t - start) / (ende - start) };
}
