/**
 * Paket 8: Zeitschätzung gegen echte Fokuszeit, nur zur Anzeige (fließt nicht in die Dringlichkeit ein).
 * Zählt wie `intern.arbeitszeit_summen`: die Aufgabe selbst und ihre direkten Unteraufgaben.
 * Reine Rechnung, getestet in fokus-zeit.test.ts.
 */
import { dauerText } from "./work-station/timer.ts";

export type FokusSitzung = { aufgabe_typ: string | null; aufgabe_id: string | null; dauer_minuten: number };
type Eltern = { id: string; parent_id?: string | null };
type DeadlineEltern = { id: string; parent_deadline_id: string | null; pruefung_id: string | null; todo_id: string | null };

/** Minuten je Aufgabe („typ:id“), Unteraufgaben zählen bei der Eltern-Aufgabe mit. */
export function fokusMinutenJeAufgabe(sitzungen: readonly FokusSitzung[], todos: readonly Eltern[], deadlines: readonly DeadlineEltern[]): Map<string, number> {
  const direkt = new Map<string, number>();
  for (const s of sitzungen) {
    if (!s.aufgabe_typ || !s.aufgabe_id || !(s.dauer_minuten > 0)) continue;
    const k = `${s.aufgabe_typ}:${s.aufgabe_id}`;
    direkt.set(k, (direkt.get(k) ?? 0) + s.dauer_minuten);
  }
  const summe = new Map(direkt);
  const dazu = (eltern: string, kind: string) => {
    const m = direkt.get(kind);
    if (m) summe.set(eltern, (summe.get(eltern) ?? 0) + m);
  };
  for (const t of todos) if (t.parent_id) dazu(`todo:${t.parent_id}`, `todo:${t.id}`);
  for (const d of deadlines) {
    const kind = `deadline:${d.id}`;
    if (d.parent_deadline_id) dazu(`deadline:${d.parent_deadline_id}`, kind);
    else if (d.pruefung_id) dazu(`pruefung:${d.pruefung_id}`, kind);
    else if (d.todo_id) dazu(`todo:${d.todo_id}`, kind);
  }
  return summe;
}

/** „1 h 20 min von 3 h“, „3 h geschätzt“, „1 h 20 min Fokus“ oder null, wenn es nichts zu zeigen gibt. */
export function zeitVergleichText(geschaetztMin: number | null, echtMin: number): string | null {
  const echt = Math.max(0, Math.round(echtMin));
  if (geschaetztMin && geschaetztMin > 0) return echt > 0 ? `${dauerText(echt)} von ${dauerText(geschaetztMin)}` : `${dauerText(geschaetztMin)} geschätzt`;
  return echt > 0 ? `${dauerText(echt)} Fokus` : null;
}
