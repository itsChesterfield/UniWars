/**
 * Hub „Tagesbogen“ (Aufgabe 14): Haken füllen eine Goldlinie; ist alles erledigt, zeigt der Hub die Abendansicht.
 * Reine Funktionen ohne Browser, getestet in hub-tagesbogen.test.ts.
 */
import { berlinDatum } from "./zeit.ts";

type Abhakbar = { id: string; quelle: "deadline" | "todo" | "pruefung" };

/** Stand des Tages: nur Abgaben und To-dos zählen, Prüfungen lassen sich nicht abhaken */
export function tagesStand(eintraege: readonly Abhakbar[], erledigt: Record<string, boolean>): { erledigt: number; gesamt: number; anteil: number; geschafft: boolean } {
  const zaehlen = eintraege.filter((e) => e.quelle !== "pruefung");
  const fertig = zaehlen.filter((e) => erledigt[e.id]).length;
  const gesamt = zaehlen.length;
  return { erledigt: fertig, gesamt, anteil: gesamt ? fertig / gesamt : 0, geschafft: gesamt > 0 && fertig === gesamt };
}

/** Gelernte Minuten an einem Kalendertag (Berlin) */
export function minutenAm(sitzungen: readonly { start: string; dauer_minuten: number }[], datum: string): number {
  return sitzungen.filter((s) => berlinDatum(new Date(s.start)) === datum).reduce((n, s) => n + (s.dauer_minuten || 0), 0);
}

/** „2 h 25“ oder „45 min“ */
export function dauerKurz(minuten: number): string {
  const m = Math.max(0, Math.round(minuten));
  if (m < 60) return `${m} min`;
  const rest = m % 60;
  return rest ? `${Math.floor(m / 60)} h ${rest}` : `${m / 60} h`;
}

/** Erster Schritt für morgen aus den Terminen des nächsten Tages */
export function morgenSatz(ereignisse: readonly { titel: string; uhr?: string; von: number; art: string }[] | undefined): string {
  const erster = [...(ereignisse ?? [])].sort((a, b) => a.von - b.von)[0];
  if (!erster) return "Morgen steht noch nichts im Kalender. Ein guter Tag, um Liegengebliebenes anzugehen.";
  const was = erster.art === "frist" ? `Abgabe ${erster.titel}` : erster.art === "pruefung" ? `Prüfung ${erster.titel}` : erster.titel;
  return erster.uhr ? `${was}, um ${erster.uhr} Uhr.` : `${was}.`;
}
