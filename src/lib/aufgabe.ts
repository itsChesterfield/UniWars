/**
 * Gemeinsamer Typ „Aufgabe“ (FEA-148 / FEA-112, Variante A).
 * Die Tabellen bleiben getrennt, die Oberfläche kennt nur noch diesen Typ:
 *   todo     → Art AUFGABE
 *   deadline → Art ABGABE (typ ABGABE), alle anderen Typen als Art AUFGABE mit Deadline
 *   pruefung → Art PRUEFUNG
 * Reine Übersetzung ohne Datenbank, getestet in aufgabe.test.ts.
 */
export type AufgabeArt = "AUFGABE" | "ABGABE" | "PRUEFUNG";
export type AufgabeQuelle = "todo" | "deadline" | "pruefung";
export type Wichtigkeit = "HOCH" | "MITTEL" | "NIEDRIG";

export const ART_NAMEN: Record<AufgabeArt, string> = {
  AUFGABE: "Aufgabe",
  ABGABE: "Abgabe",
  PRUEFUNG: "Prüfung",
};

export type Unteraufgaben = { gesamt: number; erledigt: number };

export type Aufgabe = {
  quelle: AufgabeQuelle;
  id: string;
  art: AufgabeArt;
  titel: string;
  fachId: string | null;
  /** Echte Deadline bzw. Prüfungstermin (ISO). */
  fertigBis: string | null;
  /** Eigene Deadline (ISO), Abstand zu fertigBis ist der Puffer. */
  selbstBis: string | null;
  /** Bearbeitungs- bzw. Lernzeitraum als Kalendertage "YYYY-MM-DD". */
  bearbeitungVon: string | null;
  bearbeitungBis: string | null;
  zeitschaetzungMin: number | null;
  wichtigkeit: Wichtigkeit;
  unteraufgaben: Unteraufgaben;
  /** Gewichtung der Note in Prozent (nur Abgabe und Prüfung), null = keine Note verknüpft. */
  gewichtung: number | null;
  /** Wert der verknüpften Note, null = ausstehend oder keine Note. */
  note: number | null;
  noteId: string | null;
  erstelltAm: string;
  erledigt: boolean;
  erledigtAm: string | null;
  /** Hängt unter einer anderen Aufgabe (eigene Liste der Eltern). */
  istUnteraufgabe: boolean;
  /** Eltern als „quelle:id“, wenn sie in derselben Liste stehen (setzt aufgabenAusZeilen). */
  eltern?: string | null;
  raum: string | null;
  dauerMinuten: number | null;
  wiederholRegel: string | null;
  /** Ursprünglicher Deadline-Typ, nur bei quelle = deadline. */
  deadlineTyp: string | null;
};

/** Verknüpfte Note, wie sie aus der Tabelle note kommt. */
export type NoteVerknuepft = { id: string; wert: number | null; gewicht: number };

type Zusatz = { unteraufgaben?: Unteraufgaben; note?: NoteVerknuepft | null };

const KEINE: Unteraufgaben = { gesamt: 0, erledigt: 0 };

export type TodoZeile = {
  id: string;
  titel: string;
  fach_id: string | null;
  prioritaet: Wichtigkeit;
  erledigt: boolean;
  erstellt_am: string;
  parent_id: string | null;
  faellig_am: string | null;
  selbst_bis?: string | null;
  bearbeitung_von?: string | null;
  bearbeitung_bis?: string | null;
  zeitschaetzung_min?: number | null;
  wiederhol_regel?: string | null;
  erledigt_am?: string | null;
};

export function ausTodo(t: TodoZeile, zusatz: Zusatz = {}): Aufgabe {
  return {
    quelle: "todo",
    id: t.id,
    art: "AUFGABE",
    titel: t.titel,
    fachId: t.fach_id,
    fertigBis: t.faellig_am,
    selbstBis: t.selbst_bis ?? null,
    bearbeitungVon: t.bearbeitung_von ?? null,
    bearbeitungBis: t.bearbeitung_bis ?? null,
    zeitschaetzungMin: t.zeitschaetzung_min ?? null,
    wichtigkeit: t.prioritaet,
    unteraufgaben: zusatz.unteraufgaben ?? KEINE,
    gewichtung: null,
    note: null,
    noteId: null,
    erstelltAm: t.erstellt_am,
    erledigt: t.erledigt,
    erledigtAm: t.erledigt_am ?? null,
    istUnteraufgabe: t.parent_id !== null,
    raum: null,
    dauerMinuten: null,
    wiederholRegel: t.wiederhol_regel ?? null,
    deadlineTyp: null,
  };
}

export type DeadlineZeile = {
  id: string;
  titel: string;
  fach_id: string | null;
  faellig_am: string;
  typ: string;
  erledigt: boolean;
  wiederhol_regel: string | null;
  todo_id: string | null;
  pruefung_id: string | null;
  parent_deadline_id: string | null;
  dauer_minuten?: number | null;
  selbst_bis?: string | null;
  bearbeitung_von?: string | null;
  bearbeitung_bis?: string | null;
  zeitschaetzung_min?: number | null;
  prioritaet?: Wichtigkeit;
  erledigt_am?: string | null;
  erstellt_am?: string;
};

export function ausDeadline(d: DeadlineZeile, zusatz: Zusatz = {}): Aufgabe {
  const istAbgabe = d.typ === "ABGABE";
  const note = istAbgabe ? zusatz.note ?? null : null;
  return {
    quelle: "deadline",
    id: d.id,
    art: istAbgabe ? "ABGABE" : "AUFGABE",
    titel: d.titel,
    fachId: d.fach_id,
    fertigBis: d.faellig_am,
    selbstBis: d.selbst_bis ?? null,
    bearbeitungVon: d.bearbeitung_von ?? null,
    bearbeitungBis: d.bearbeitung_bis ?? null,
    zeitschaetzungMin: d.zeitschaetzung_min ?? null,
    wichtigkeit: d.prioritaet ?? "MITTEL",
    unteraufgaben: zusatz.unteraufgaben ?? KEINE,
    gewichtung: note ? note.gewicht : null,
    note: note ? note.wert : null,
    noteId: note ? note.id : null,
    // Altdaten ohne erstellt_am: als heute angelegt behandeln (Alter 0).
    erstelltAm: d.erstellt_am ?? d.faellig_am,
    erledigt: d.erledigt,
    erledigtAm: d.erledigt_am ?? null,
    istUnteraufgabe: d.todo_id !== null || d.pruefung_id !== null || d.parent_deadline_id !== null,
    raum: null,
    dauerMinuten: d.dauer_minuten ?? null,
    wiederholRegel: d.wiederhol_regel,
    deadlineTyp: d.typ,
  };
}

export type PruefungZeile = {
  id: string;
  titel: string;
  fach_id: string;
  datum: string;
  raum: string | null;
  status: string;
  dauer_minuten: number | null;
  selbst_bis?: string | null;
  bearbeitung_von?: string | null;
  bearbeitung_bis?: string | null;
  zeitschaetzung_min?: number | null;
  prioritaet?: Wichtigkeit;
  erstellt_am?: string;
};

export function ausPruefung(p: PruefungZeile, zusatz: Zusatz = {}): Aufgabe {
  const note = zusatz.note ?? null;
  return {
    quelle: "pruefung",
    id: p.id,
    art: "PRUEFUNG",
    titel: p.titel,
    fachId: p.fach_id,
    fertigBis: p.datum,
    selbstBis: p.selbst_bis ?? null,
    bearbeitungVon: p.bearbeitung_von ?? null,
    bearbeitungBis: p.bearbeitung_bis ?? null,
    zeitschaetzungMin: p.zeitschaetzung_min ?? null,
    wichtigkeit: p.prioritaet ?? "MITTEL",
    unteraufgaben: zusatz.unteraufgaben ?? KEINE,
    gewichtung: note ? note.gewicht : null,
    note: note ? note.wert : null,
    noteId: note ? note.id : null,
    erstelltAm: p.erstellt_am ?? p.datum,
    // Eine Prüfung ist erledigt, sobald ein Ergebnis eingetragen ist.
    erledigt: p.status !== "ANSTEHEND",
    erledigtAm: null,
    istUnteraufgabe: false,
    raum: p.raum,
    dauerMinuten: p.dauer_minuten,
    wiederholRegel: null,
    deadlineTyp: null,
  };
}

/** Anteil erledigter Unteraufgaben in Prozent (0 bis 100), null ohne Unteraufgaben. */
export function fortschrittProzent(u: Unteraufgaben): number | null {
  if (u.gesamt <= 0) return null;
  return Math.round((Math.min(u.erledigt, u.gesamt) / u.gesamt) * 100);
}

/** Schlüssel, der eine Aufgabe über alle drei Tabellen eindeutig macht. */
export function aufgabeSchluessel(a: Pick<Aufgabe, "quelle" | "id">): string {
  return `${a.quelle}:${a.id}`;
}

/** Zählt Unteraufgaben pro Eltern-Schlüssel, z. B. aus todo.parent_id oder deadline.todo_id. */
export function unteraufgabenZaehlen(
  eintraege: readonly { eltern: string | null; erledigt: boolean }[],
): Map<string, Unteraufgaben> {
  const karte = new Map<string, Unteraufgaben>();
  for (const e of eintraege) {
    if (!e.eltern) continue;
    const bisher = karte.get(e.eltern) ?? { gesamt: 0, erledigt: 0 };
    karte.set(e.eltern, { gesamt: bisher.gesamt + 1, erledigt: bisher.erledigt + (e.erledigt ? 1 : 0) });
  }
  return karte;
}
