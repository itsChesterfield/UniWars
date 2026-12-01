/**
 * Lernraum „jedes Fach ein Raum“ (Aufgabe 14): genau ein nächster Schritt je Fach. Feste Reihenfolge, damit
 * der Vorschlag nachvollziehbar bleibt: 1. fällige Karten, 2. Abgabe in den nächsten 7 Tagen,
 * 3. Prüfung in den nächsten 21 Tagen, 4. sonst eine Frage an Studio. Reine Funktionen, getestet.
 */
export type RaumDaten = {
  fachId: string;
  /** Stapel des Fachs mit Kartenzahl und fälligen Karten */
  stapel: { id: string; anzahl: number; faellig: number }[];
  /** offene Abgaben des Fachs */
  abgaben: { id: string; titel: string; faellig_am: string }[];
  /** anstehende Prüfungen des Fachs */
  pruefungen: { id: string; titel: string; datum: string }[];
};

export type Schritt = { satz: string; knopf: string; href: string; art: "karten" | "abgabe" | "pruefung" | "frage" };

const TAG = 86_400_000;
const tageBis = (iso: string, jetzt: Date) => Math.ceil((new Date(iso).getTime() - jetzt.getTime()) / TAG);
const inTagen = (t: number) => (t <= 0 ? "heute" : t === 1 ? "morgen" : `in ${t} Tagen`);

export function naechsterSchritt(r: RaumDaten, jetzt: Date): Schritt {
  const faellig = r.stapel.reduce((n, s) => n + s.faellig, 0);
  if (faellig > 0) {
    const meist = [...r.stapel].sort((a, b) => b.faellig - a.faellig)[0];
    return { art: "karten", satz: faellig === 1 ? "Eine Karteikarte ist fällig." : `${faellig} Karteikarten sind fällig.`, knopf: "Karten lernen", href: `/karteikarten/${meist.id}` };
  }
  const abgabe = r.abgaben
    .filter((a) => tageBis(a.faellig_am, jetzt) >= 0 && tageBis(a.faellig_am, jetzt) <= 7)
    .sort((a, b) => a.faellig_am.localeCompare(b.faellig_am))[0];
  if (abgabe) return { art: "abgabe", satz: `${abgabe.titel} ist ${inTagen(tageBis(abgabe.faellig_am, jetzt))} fällig.`, knopf: "Zur Abgabe", href: "/aufgaben" };
  const pruefung = r.pruefungen
    .filter((p) => tageBis(p.datum, jetzt) >= 0 && tageBis(p.datum, jetzt) <= 21)
    .sort((a, b) => a.datum.localeCompare(b.datum))[0];
  if (pruefung) return { art: "pruefung", satz: `${pruefung.titel} ist ${inTagen(tageBis(pruefung.datum, jetzt))}. Lass dich von Studio abfragen.`, knopf: "Abfragen lassen", href: `/lernraum/${r.fachId}` };
  return { art: "frage", satz: "Nichts offen. Stell Studio eine Frage zu deinen Quellen.", knopf: "Raum öffnen", href: `/lernraum/${r.fachId}` };
}

/** Lernstand des Fachs für den Ring: Anteil der Karten, die gerade nicht fällig sind (ohne Karten 0) */
export function raumStand(r: Pick<RaumDaten, "stapel">): number {
  const alle = r.stapel.reduce((n, s) => n + s.anzahl, 0);
  if (!alle) return 0;
  return 1 - r.stapel.reduce((n, s) => n + s.faellig, 0) / alle;
}

/** Zeile unter dem Fachnamen: nächste Prüfung oder Abgabe */
export function raumUnter(r: RaumDaten, jetzt: Date): string {
  const p = r.pruefungen.filter((x) => tageBis(x.datum, jetzt) >= 0).sort((a, b) => a.datum.localeCompare(b.datum))[0];
  if (p) return `Prüfung ${inTagen(tageBis(p.datum, jetzt))}`;
  const a = r.abgaben.filter((x) => tageBis(x.faellig_am, jetzt) >= 0).sort((x, y) => x.faellig_am.localeCompare(y.faellig_am))[0];
  if (a) return `Abgabe ${inTagen(tageBis(a.faellig_am, jetzt))}`;
  return "Keine Prüfung eingetragen";
}
