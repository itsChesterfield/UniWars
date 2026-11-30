import type { FachOption } from "@/lib/fach-option";

export type FachGruppe<T> = {
  /** null: ohne Fach oder ein Fach, das nicht mehr aktiv ist */
  fach: FachOption | null;
  eintraege: T[];
};

/**
 * Einträge nach Fach gruppieren, in der Reihenfolge der Fächer; „ohne Fach“ zuletzt.
 * Leere Gruppen fallen weg. Die Reihenfolge in einer Gruppe bleibt wie übergeben.
 */
export function nachFachGruppieren<T>(eintraege: readonly T[], fachVon: (e: T) => string | null, faecher: readonly FachOption[]): FachGruppe<T>[] {
  const gruppen = faecher.map((fach) => ({ fach, eintraege: [] as T[] }));
  const ohne: T[] = [];
  for (const e of eintraege) {
    const id = fachVon(e);
    const g = id ? gruppen.find((x) => x.fach.id === id) : undefined;
    if (g) g.eintraege.push(e);
    else ohne.push(e);
  }
  const ergebnis: FachGruppe<T>[] = gruppen.filter((g) => g.eintraege.length > 0);
  if (ohne.length) ergebnis.push({ fach: null, eintraege: ohne });
  return ergebnis;
}
