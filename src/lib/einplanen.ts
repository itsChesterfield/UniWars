/**
 * Einplanen und Bestanden (Aufgabe 17, Schritt 4b). Nur Regeln; Ablauf in `components/hub/hub-tisch.tsx`.
 * Eingeplant wird mit dem vorhandenen Feld `todo.faellig_am`: Eine heute fällige Aufgabe ohne Uhrzeit bekommt
 * den Beginn der freien Lücke. Fristen bekommen das erst mit einem eigenen Zeitfeld (Max).
 */
import { berlinDatum, berlinMitternacht, berlinUhrzeit } from "./zeit.ts";
import { dauerText } from "./freude.ts";
import type { Ereignis } from "./hub-buehne.ts";

/** Angenommene Dauer eines eingeplanten Blocks im Tag (eine Stunde, so bleibt der Titel lesbar), solange es kein Dauer-Feld gibt */
export const EINGEPLANT_STUNDEN = 1;

const stunde = (d: Date) => {
  const [h, m] = berlinUhrzeit(d).split(":").map(Number);
  return h + m / 60;
};

/** 00:00 und 23:59 heißen „irgendwann an dem Tag“ */
export const ohneUhrzeit = (iso: string) => ["00:00", "23:59"].includes(berlinUhrzeit(new Date(iso)));

/** Beginn der Lücke, frühestens jetzt, auf die nächste Viertelstunde aufgerundet (ISO) */
export function einplanZeit(lueckeVon: number, jetzt: Date): string {
  const von = Math.ceil(Math.max(lueckeVon, stunde(jetzt)) * 4) / 4;
  return new Date(berlinMitternacht(berlinDatum(jetzt)).getTime() + von * 3_600_000).toISOString();
}

type Todo = { id: string; titel: string; fach_id: string | null; faellig_am: string | null; erledigt: boolean; parent_id: string | null };

/** Heute eingeplante Aufgaben als Blöcke für „Dein Tag“ */
export function eingeplanteAufgaben(todos: Todo[], jetzt: Date): Ereignis[] {
  const heute = berlinDatum(jetzt);
  return todos
    .filter((t) => !t.erledigt && !t.parent_id && t.faellig_am && berlinDatum(new Date(t.faellig_am)) === heute && !ohneUhrzeit(t.faellig_am))
    .map((t) => {
      const von = stunde(new Date(t.faellig_am as string));
      return { id: t.id, von, bis: Math.min(24, von + EINGEPLANT_STUNDEN), titel: t.titel, ort: "", fachId: t.fach_id, art: "stunde" as const };
    });
}

/** Beginn des laufenden Semesters: Wintersemester ab 1. Oktober, Sommersemester ab 1. April */
export function semesterBeginn(jetzt: Date): Date {
  const [j, m] = berlinDatum(jetzt).split("-").map(Number);
  if (m >= 10) return berlinMitternacht(`${j}-10-01`);
  if (m <= 3) return berlinMitternacht(`${j - 1}-10-01`);
  return berlinMitternacht(`${j}-04-01`);
}

type Pruefung = { id: string; titel: string; datum: string; fach_id: string | null; status?: string | null };

/** Vergangene Klausuren der letzten 60 Tage ohne Ergebnis: dafür fragt der Hub „Wie ist es gelaufen?“ */
export function ergebnisOffen<P extends Pruefung>(pruefungen: P[], jetzt: Date): P[] {
  const t = jetzt.getTime();
  return pruefungen
    .filter((p) => (p.status ?? "ANSTEHEND") === "ANSTEHEND" && new Date(p.datum).getTime() + 3 * 3_600_000 < t && new Date(p.datum).getTime() > t - 60 * 86_400_000)
    .sort((a, b) => a.datum.localeCompare(b.datum));
}

export function bestandenImSemester<P extends Pruefung>(pruefungen: P[], jetzt: Date): P[] {
  const ab = semesterBeginn(jetzt).getTime();
  return pruefungen.filter((p) => p.status === "BESTANDEN" && new Date(p.datum).getTime() >= ab).sort((a, b) => a.datum.localeCompare(b.datum));
}

/** Zusammenfassung nach „Bestanden“: nur, was die Daten hergeben */
export function bestandenSatz(name: string, fachId: string | null, sessions: { start: string; dauer_minuten: number; fach_id: string | null }[], jetzt: Date): string {
  const ab = semesterBeginn(jetzt).getTime();
  const min = fachId ? sessions.filter((s) => s.fach_id === fachId && new Date(s.start).getTime() >= ab).reduce((n, s) => n + s.dauer_minuten, 0) : 0;
  return min ? `${name} bestanden. Dafür hast du in diesem Semester ${dauerText(min * 60_000)} gelernt.` : `${name} bestanden.`;
}
