/**
 * Fokus als Ritual (Aufgabe 14): Runden mit Ziel und Antwort („Ja“, „Teilweise“, „Noch nicht“).
 * Bis die Datenbank Ziel und Ergebnis speichert (Migration `lern_session_ziel`, wartet auf Max),
 * bleiben die Runden des Tages nur in diesem Browser. Reine Funktionen, ohne Browser testbar.
 */
export type ZielErgebnis = "ja" | "teilweise" | "nein";

export type ZielRunde = { ziel: string; fachId: string | null; minuten: number; ergebnis: ZielErgebnis; um: number };

export const ERGEBNIS_TEXT: Record<ZielErgebnis, string> = { ja: "geschafft", teilweise: "teilweise", nein: "noch nicht" };

/** Schlüssel je Kalendertag in Ortszeit, damit die Liste um Mitternacht leer beginnt */
export function rundenSchluessel(jetzt: Date): string {
  const t = (n: number) => String(n).padStart(2, "0");
  return `universe-ws-runden-${jetzt.getFullYear()}-${t(jetzt.getMonth() + 1)}-${t(jetzt.getDate())}`;
}

/** Gespeicherte Liste lesen; Unlesbares und fremde Einträge fallen weg */
export function rundenLesen(roh: string | null): ZielRunde[] {
  if (!roh) return [];
  try {
    const liste: unknown = JSON.parse(roh);
    if (!Array.isArray(liste)) return [];
    return liste.filter(
      (r): r is ZielRunde =>
        typeof r === "object" &&
        r !== null &&
        typeof (r as ZielRunde).ziel === "string" &&
        typeof (r as ZielRunde).minuten === "number" &&
        ["ja", "teilweise", "nein"].includes((r as ZielRunde).ergebnis),
    );
  } catch {
    return [];
  }
}

/** Zeile unter dem Ziel: „Methodenlehre, 25 min, geschafft“ */
export function rundenMeta(r: ZielRunde, fachName: string | null): string {
  return [fachName ?? "Allgemein", `${Math.round(r.minuten)} min`, ERGEBNIS_TEXT[r.ergebnis]].join(", ");
}
