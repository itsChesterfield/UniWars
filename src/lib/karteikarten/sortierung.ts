/**
 * Sortieren der Karteikarten-Übersicht (Aufgabe 15, Entwurf E). Reine Funktionen, getestet in sortierung.test.ts.
 * Erster Klick: A, größter oder neuester Wert zuerst; zweiter Klick auf dieselbe Art dreht um.
 * „Fällig zuerst“ ist der Standard: was heute dran ist, steht vorn.
 */
export type SortArt = "faellig" | "name" | "groesse" | "bearbeitet" | "erstellt";
export type Sortierung = { art: SortArt; auf: boolean };

export const SORTIERUNGEN: { art: SortArt; name: string; ab: string; auf: string }[] = [
  { art: "faellig", name: "Fällig", ab: "meiste fällige zuerst", auf: "wenigste fällige zuerst" },
  { art: "name", name: "Name", ab: "A bis Z", auf: "Z bis A" },
  { art: "groesse", name: "Größe", ab: "größte zuerst", auf: "kleinste zuerst" },
  { art: "bearbeitet", name: "Zuletzt bearbeitet", ab: "neueste zuerst", auf: "älteste zuerst" },
  { art: "erstellt", name: "Zuletzt erstellt", ab: "neueste zuerst", auf: "älteste zuerst" },
];

export const STANDARD_SORTIERUNG: Sortierung = { art: "faellig", auf: false };

export type Sortierbar = { name: string; faellig: number; groesse: number; geaendert_am: string; erstellt_am: string };

/** Als Text im Browser-Speicher: „faellig:ab“ */
export function sortierungLesen(text: string | null): Sortierung {
  const [art, richtung] = (text ?? "").split(":");
  if (!SORTIERUNGEN.some((s) => s.art === art)) return STANDARD_SORTIERUNG;
  return { art: art as SortArt, auf: richtung === "auf" };
}

export const sortierungText = (s: Sortierung) => `${s.art}:${s.auf ? "auf" : "ab"}`;

/** Nächster Zustand nach einem Klick auf `art` */
export function klick(s: Sortierung, art: SortArt): Sortierung {
  return s.art === art ? { art, auf: !s.auf } : { art, auf: false };
}

const nachName = (a: Sortierbar, b: Sortierbar) => a.name.localeCompare(b.name, "de", { sensitivity: "base", numeric: true });

export function sortieren<T extends Sortierbar>(liste: readonly T[], s: Sortierung): T[] {
  const wert = (x: T): number =>
    s.art === "faellig" ? x.faellig : s.art === "groesse" ? x.groesse : new Date(s.art === "bearbeitet" ? x.geaendert_am : x.erstellt_am).getTime();
  return [...liste].sort((a, b) => {
    if (s.art === "name") return s.auf ? nachName(b, a) : nachName(a, b);
    const d = s.auf ? wert(a) - wert(b) : wert(b) - wert(a);
    return d || nachName(a, b);
  });
}
