/**
 * Paket 7 (Konzept Abschnitt 8): Semester-Linie oben auf „Aufgaben“. Links steht heute, rechts das Ende des
 * Prüfungszeitraums (sonst Vorlesungsende). Nur Abgaben und Prüfungen. Reine Rechnung, getestet in semester-linie.test.ts.
 */
import { berlinDatum, berlinMitternacht, berlinTageZwischen } from "./zeit.ts";
import type { SemesterTermine } from "./semester.ts";

export type LinienEintrag = {
  quelle: "deadline" | "pruefung";
  id: string;
  art: "ABGABE" | "PRUEFUNG";
  titel: string;
  fachId: string | null;
  termin: string;
  raum: string | null;
};

export type LinienPunkt = {
  /** Lage 0 (heute) bis 1 (Ende), Mittel der zusammengefassten Einträge */
  lage: number;
  art: "ABGABE" | "PRUEFUNG" | "GEMISCHT";
  eintraege: LinienEintrag[];
};

export type LinienMarke = { lage: number; text: string; art: "woche" | "monat" };

export type SemesterLinie =
  | { leer: true }
  | {
      leer: false;
      punkte: LinienPunkt[];
      marken: LinienMarke[];
      /** Hinterlegter Prüfungszeitraum, auf die Linie geschnitten; null ohne Prüfungszeitraum oder wenn er vorbei ist */
      pruefungszeit: { von: number; bis: number } | null;
      naechstePruefung: { eintrag: LinienEintrag; tage: number } | null;
      endeDatum: string;
    };

/** Punkte, die näher als dieser Anteil der Linienbreite beieinander liegen, werden zu einem Punkt mit Zahl. */
export const MINDESTABSTAND = 0.035;
/** Wochenmarken, die so nah an einem Monatsanfang oder am rechten Rand liegen, entfallen. */
const MARKE_FREI = 0.04;
/** Links steht „heute“: dort bleibt mehr Platz frei. */
const MARKE_FREI_LINKS = 0.07;

const MONATE = ["Jan", "Feb", "März", "Apr", "Mai", "Juni", "Juli", "Aug", "Sep", "Okt", "Nov", "Dez"];

function wochentagNr(datum: string): number {
  return new Date(`${datum}T12:00:00Z`).getUTCDay();
}

export function semesterLinie(eintraege: readonly LinienEintrag[], jetzt: Date, termine: SemesterTermine | null): SemesterLinie {
  if (!termine) return { leer: true };
  const heute = berlinDatum(jetzt);
  const endeDatum = termine.pruefung_ende ?? termine.vorlesung_ende;
  if (endeDatum < heute) return { leer: true };

  const start = berlinMitternacht(heute).getTime();
  const tage = Math.round((Date.parse(`${endeDatum}T00:00:00Z`) - Date.parse(`${heute}T00:00:00Z`)) / 86_400_000) + 1;
  const ende = berlinMitternacht(heute, tage).getTime();
  const lageVon = (zeit: number) => Math.min(1, Math.max(0, (zeit - start) / (ende - start)));

  const sichtbar = eintraege
    .map((e) => ({ e, zeit: Date.parse(e.termin) }))
    .filter(({ zeit }) => Number.isFinite(zeit) && zeit >= start && zeit < ende)
    .sort((a, b) => a.zeit - b.zeit || a.e.titel.localeCompare(b.e.titel, "de"));

  // Zusammenfassen: der Reihe nach, solange der Abstand zum letzten Punkt der Gruppe klein bleibt
  const gruppen: { lagen: number[]; eintraege: LinienEintrag[] }[] = [];
  for (const { e, zeit } of sichtbar) {
    const lage = lageVon(zeit);
    const letzte = gruppen.at(-1);
    if (letzte && lage - (letzte.lagen.at(-1) as number) < MINDESTABSTAND) {
      letzte.lagen.push(lage);
      letzte.eintraege.push(e);
    } else gruppen.push({ lagen: [lage], eintraege: [e] });
  }
  const punkte: LinienPunkt[] = gruppen.map((g) => {
    const arten = new Set(g.eintraege.map((e) => e.art));
    return {
      lage: g.lagen.reduce((s, l) => s + l, 0) / g.lagen.length,
      art: arten.size > 1 ? "GEMISCHT" : g.eintraege[0].art,
      eintraege: g.eintraege,
    };
  });

  // Marken: jeder Monatsanfang und jeder Montag; Montage dicht an einem Monatsanfang oder am Rand entfallen
  const monate: LinienMarke[] = [];
  const wochen: LinienMarke[] = [];
  for (let i = 1; i < tage; i++) {
    const datum = berlinDatum(new Date(berlinMitternacht(heute, i).getTime() + 12 * 3_600_000));
    const lage = lageVon(berlinMitternacht(heute, i).getTime());
    const [, m, t] = datum.split("-").map(Number);
    if (t === 1 && lage > MARKE_FREI_LINKS) monate.push({ lage, text: MONATE[m - 1], art: "monat" });
    else if (wochentagNr(datum) === 1) wochen.push({ lage, text: `${t}.${m}.`, art: "woche" });
  }
  const marken = [
    ...monate,
    ...wochen.filter((w) => w.lage > MARKE_FREI_LINKS && w.lage < 1 - MARKE_FREI && monate.every((mo) => Math.abs(mo.lage - w.lage) >= MARKE_FREI)),
  ].sort((a, b) => a.lage - b.lage);

  let pruefungszeit: { von: number; bis: number } | null = null;
  if (termine.pruefung_beginn && termine.pruefung_ende && termine.pruefung_ende >= heute) {
    const von = termine.pruefung_beginn <= heute ? 0 : lageVon(berlinMitternacht(termine.pruefung_beginn).getTime());
    pruefungszeit = { von, bis: lageVon(berlinMitternacht(termine.pruefung_ende, 1).getTime()) };
  }

  const naechste = sichtbar.find(({ e, zeit }) => e.art === "PRUEFUNG" && zeit >= jetzt.getTime());
  return {
    leer: false,
    punkte,
    marken,
    pruefungszeit,
    naechstePruefung: naechste ? { eintrag: naechste.e, tage: berlinTageZwischen(jetzt, new Date(naechste.zeit)) } : null,
    endeDatum,
  };
}

/** „heute“, „morgen“, „in 23 Tagen“ */
export function abstandText(tage: number): string {
  if (tage <= 0) return "heute";
  if (tage === 1) return "morgen";
  return `in ${tage} Tagen`;
}
