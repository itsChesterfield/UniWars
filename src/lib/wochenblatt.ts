/**
 * Fortschritt „die Woche auf einem Blatt“ (Aufgabe 14). Reine Rechnung, getestet in wochenblatt.test.ts.
 * Tage in der Ortszeit des Browsers wie in lib/fortschritt.ts.
 */
import { dauerText, minutenProTag, wochenbeginn, type Sitzung } from "./fortschritt.ts";

export type Woche = { montag: Date; tage: number[]; minuten: number; runden: number; lerntage: number; faecher: number };

export function wocheVon(sitzungen: readonly Sitzung[], montag: Date): Woche {
  const ende = new Date(montag);
  ende.setDate(montag.getDate() + 7);
  const drin = sitzungen.filter((s) => {
    const t = new Date(s.start);
    return t >= montag && t < ende;
  });
  const tage = minutenProTag(sitzungen, montag);
  return {
    montag,
    tage,
    minuten: tage.reduce((a, b) => a + b, 0),
    runden: drin.length,
    lerntage: tage.filter((m) => m > 0).length,
    faecher: new Set(drin.map((s) => s.fach_id).filter(Boolean)).size,
  };
}

/** Montag `zurueck` Wochen vor der Woche von `jetzt` */
export function montagVor(jetzt: Date, zurueck: number): Date {
  const m = wochenbeginn(jetzt);
  m.setDate(m.getDate() - 7 * zurueck);
  return m;
}

/** „14,5 h“ oder „45 min“ */
export function stundenText(minuten: number): string {
  // Überall dieselbe Schreibweise wie im Kopf des Fortschritts („1 h 35 min“ statt „1,6 h“)
  return dauerText(Math.round(minuten));
}

/** Ein Satz zur Woche: stärkste Woche, Vergleich mit der Woche davor oder ein ruhiger Satz */
export function wochenSatz(woche: Woche, davor: Woche | null, besteFrueher: number): string {
  if (woche.minuten === 0) return "In dieser Woche noch keine Lernzeit.";
  if (besteFrueher > 0 && woche.minuten > besteFrueher) return "Deine stärkste Woche bisher.";
  if (davor && davor.minuten > 0) {
    const diff = woche.minuten - davor.minuten;
    if (Math.abs(diff) < 30) return "Etwa so viel wie in der Woche davor.";
    return diff > 0 ? `${stundenText(diff)} mehr als in der Woche davor.` : `${stundenText(-diff)} weniger als in der Woche davor.`;
  }
  return woche.lerntage === 1 ? "An einem Tag gelernt." : `An ${woche.lerntage} Tagen gelernt.`;
}

/** „24. bis 30. November“ oder „29. Dezember bis 4. Januar“ */
export function wochenSpanne(montag: Date): string {
  const sonntag = new Date(montag);
  sonntag.setDate(montag.getDate() + 6);
  const tag = (d: Date) => d.getDate();
  const monat = (d: Date) => new Intl.DateTimeFormat("de-DE", { month: "long" }).format(d);
  return montag.getMonth() === sonntag.getMonth() ? `${tag(montag)}. bis ${tag(sonntag)}. ${monat(sonntag)}` : `${tag(montag)}. ${monat(montag)} bis ${tag(sonntag)}. ${monat(sonntag)}`;
}
