/**
 * Aufgaben-Seite (Paket 3): baut aus den drei Tabellen die gemeinsame Liste und teilt sie auf die Ansichten auf.
 * Reine Funktionen, getestet in aufgaben-liste.test.ts.
 */
import {
  ausDeadline,
  ausPruefung,
  ausTodo,
  unteraufgabenZaehlen,
  type Aufgabe,
  type DeadlineZeile,
  type NoteVerknuepft,
  type PruefungZeile,
  type TodoZeile,
} from "./aufgabe.ts";
import { erledigtDieseWoche, istAbgabeOderPruefungBald, istInInbox, istOffen, istUeberfaellig } from "./aufgabe-regeln.ts";
import { nachDringlichkeit } from "./dringlichkeit.ts";

export type Ansicht = "dringlichkeit" | "fach" | "inbox" | "ueberfaellig" | "erledigt";

export const ANSICHTEN: { ansicht: Ansicht; name: string }[] = [
  { ansicht: "dringlichkeit", name: "Nach Dringlichkeit" },
  { ansicht: "fach", name: "Nach Fach" },
  { ansicht: "inbox", name: "Inbox" },
  { ansicht: "ueberfaellig", name: "Überfällig" },
  { ansicht: "erledigt", name: "Erledigt" },
];

/** Höchstens so viele Einträge zeigt der feste Block „Abgaben und Prüfungen“, bevor „Alle anzeigen“ kommt. */
export const BLOCK_HOECHSTENS = 5;

type NoteZeile = { id: string; wert: number | null; gewicht: number; pruefung_id: string | null; deadline_id?: string | null };

/**
 * Übersetzt die Zeilen in Aufgaben, mit Fortschritt der Unteraufgaben und verknüpfter Note.
 * Unteraufgaben, deren Eltern man nicht sieht (nur eingeladen), stehen als eigene Aufgabe in der Liste.
 */
export function aufgabenAusZeilen(daten: {
  todos: readonly TodoZeile[];
  deadlines: readonly DeadlineZeile[];
  pruefungen: readonly PruefungZeile[];
  noten: readonly NoteZeile[];
}): Aufgabe[] {
  const todoIds = new Set(daten.todos.map((t) => t.id));
  const deadlineIds = new Set(daten.deadlines.map((d) => d.id));
  const pruefungIds = new Set(daten.pruefungen.map((p) => p.id));

  const unter = unteraufgabenZaehlen([
    ...daten.todos.map((t) => ({ eltern: t.parent_id ? `todo:${t.parent_id}` : null, erledigt: t.erledigt })),
    ...daten.deadlines.map((d) => ({
      eltern: d.todo_id ? `todo:${d.todo_id}` : d.pruefung_id ? `pruefung:${d.pruefung_id}` : d.parent_deadline_id ? `deadline:${d.parent_deadline_id}` : null,
      erledigt: d.erledigt,
    })),
  ]);

  const notePruefung = new Map<string, NoteVerknuepft>();
  const noteDeadline = new Map<string, NoteVerknuepft>();
  for (const n of daten.noten) {
    const verknuepft = { id: n.id, wert: n.wert, gewicht: n.gewicht };
    if (n.pruefung_id) notePruefung.set(n.pruefung_id, verknuepft);
    if (n.deadline_id) noteDeadline.set(n.deadline_id, verknuepft);
  }

  const todos = daten.todos.map((t) => {
    const a = ausTodo(t, { unteraufgaben: unter.get(`todo:${t.id}`) });
    const istUnteraufgabe = t.parent_id !== null && todoIds.has(t.parent_id);
    return { ...a, istUnteraufgabe, eltern: istUnteraufgabe ? `todo:${t.parent_id}` : null };
  });
  const deadlines = daten.deadlines.map((d) => {
    const a = ausDeadline(d, { unteraufgaben: unter.get(`deadline:${d.id}`), note: noteDeadline.get(d.id) });
    const elternSichtbar =
      (d.todo_id !== null && todoIds.has(d.todo_id)) ||
      (d.pruefung_id !== null && pruefungIds.has(d.pruefung_id)) ||
      (d.parent_deadline_id !== null && deadlineIds.has(d.parent_deadline_id));
    const eltern = !elternSichtbar ? null : d.todo_id ? `todo:${d.todo_id}` : d.pruefung_id ? `pruefung:${d.pruefung_id}` : `deadline:${d.parent_deadline_id}`;
    return { ...a, istUnteraufgabe: elternSichtbar, eltern };
  });
  const pruefungen = daten.pruefungen.map((p) => ausPruefung(p, { unteraufgaben: unter.get(`pruefung:${p.id}`), note: notePruefung.get(p.id) }));
  return [...deadlines, ...pruefungen, ...todos];
}

/** Fester Block oben: Abgaben und Prüfungen der nächsten 14 Tage, nach Dringlichkeit. */
export function blockAbgabenPruefungen(aufgaben: readonly Aufgabe[], jetzt: Date): Aufgabe[] {
  return nachDringlichkeit(aufgaben.filter((a) => istAbgabeOderPruefungBald(a, jetzt)), jetzt, aufgaben);
}

export type Gruppe = { fachId: string | null; aufgaben: Aufgabe[] };

/** Gruppen nach Fach in der Reihenfolge der Fächer, ohne Fach zuletzt. Leere Gruppen fallen weg. */
export function nachFachGruppieren(aufgaben: readonly Aufgabe[], fachReihenfolge: readonly string[]): Gruppe[] {
  const gruppen = new Map<string | null, Aufgabe[]>();
  for (const a of aufgaben) {
    const schluessel = a.fachId && fachReihenfolge.includes(a.fachId) ? a.fachId : null;
    gruppen.set(schluessel, [...(gruppen.get(schluessel) ?? []), a]);
  }
  const ergebnis: Gruppe[] = [];
  for (const id of fachReihenfolge) {
    const liste = gruppen.get(id);
    if (liste?.length) ergebnis.push({ fachId: id, aufgaben: liste });
  }
  const ohne = gruppen.get(null);
  if (ohne?.length) ergebnis.push({ fachId: null, aufgaben: ohne });
  return ergebnis;
}

/**
 * Inhalt einer Ansicht. „Nach Dringlichkeit“ und „Nach Fach“ zeigen alles Offene außer Überfälligem;
 * was im festen Block oben steht, wiederholt „Nach Dringlichkeit“ nicht.
 */
export function ansichtInhalt(ansicht: Ansicht, aufgaben: readonly Aufgabe[], jetzt: Date, fachReihenfolge: readonly string[]): Gruppe[] {
  const offenAktuell = aufgaben.filter((a) => istOffen(a) && !istUeberfaellig(a, jetzt));
  switch (ansicht) {
    case "dringlichkeit": {
      const imBlock = new Set(blockAbgabenPruefungen(aufgaben, jetzt));
      return [{ fachId: null, aufgaben: nachDringlichkeit(offenAktuell.filter((a) => !imBlock.has(a)), jetzt, aufgaben) }];
    }
    case "fach":
      return nachFachGruppieren(nachDringlichkeit(offenAktuell, jetzt, aufgaben), fachReihenfolge);
    case "inbox":
      return [{ fachId: null, aufgaben: nachDringlichkeit(aufgaben.filter((a) => istInInbox(a, jetzt)), jetzt, aufgaben) }];
    case "ueberfaellig": {
      const liste = aufgaben.filter((a) => istUeberfaellig(a, jetzt));
      const zeit = (a: Aufgabe) => new Date(a.fertigBis ?? a.bearbeitungBis ?? a.erstelltAm).getTime();
      return [{ fachId: null, aufgaben: liste.sort((x, y) => zeit(x) - zeit(y)) }];
    }
    case "erledigt": {
      const liste = aufgaben
        .filter((a) => erledigtDieseWoche(a, jetzt))
        .sort((x, y) => new Date(y.erledigtAm ?? 0).getTime() - new Date(x.erledigtAm ?? 0).getTime());
      return nachFachGruppieren(liste, fachReihenfolge);
    }
  }
}

/** Anzahl je Ansicht, für die Zahl am Umschalter. */
export function ansichtZahlen(aufgaben: readonly Aufgabe[], jetzt: Date): Record<Ansicht, number> {
  return {
    dringlichkeit: aufgaben.filter((a) => istOffen(a) && !istUeberfaellig(a, jetzt)).length,
    fach: aufgaben.filter((a) => istOffen(a) && !istUeberfaellig(a, jetzt)).length,
    inbox: aufgaben.filter((a) => istInInbox(a, jetzt)).length,
    ueberfaellig: aufgaben.filter((a) => istUeberfaellig(a, jetzt)).length,
    erledigt: aufgaben.filter((a) => erledigtDieseWoche(a, jetzt)).length,
  };
}

export type OrdnerArt = "abgaben" | "pruefungen" | "aufgaben" | "inbox" | "ueberfaellig" | "erledigt";

export const ORDNER: { art: OrdnerArt; name: string }[] = [
  { art: "abgaben", name: "Abgaben" },
  { art: "pruefungen", name: "Prüfungen" },
  { art: "aufgaben", name: "Aufgaben" },
  { art: "inbox", name: "Inbox" },
  { art: "ueberfaellig", name: "Überfällig" },
  { art: "erledigt", name: "Erledigt" },
];

/**
 * Ordner statt Umschalter (Rückmeldung Max, 11.12.): jede Aufgabe liegt in genau einem Ordner.
 * Abgaben und Prüfungen haben eigene Ordner (nie in der Inbox); offene Aufgaben ohne Fach oder ohne Endpunkt liegen in der Inbox, die übrigen in Fach-Ordnern;
 * Überfälliges und Erledigtes (diese Woche, nach Fach) in eigenen Ordnern. Innerhalb nach Dringlichkeit.
 */
/**
 * Fach-Ordner nach Dringlichkeit (Max 11.12.): Die Liste kommt schon sortiert; ein Fach steht dort,
 * wo seine dringendste Aufgabe steht. Innerhalb eines Fachs bleibt die Reihenfolge.
 */
export function fachOrdnerNachDringlichkeit(sortiert: readonly Aufgabe[]): Gruppe[] {
  const gruppen = new Map<string | null, Aufgabe[]>();
  for (const a of sortiert) gruppen.set(a.fachId, [...(gruppen.get(a.fachId) ?? []), a]);
  return [...gruppen].map(([fachId, liste]) => ({ fachId, aufgaben: liste }));
}

export function ordnerInhalt(aufgaben: readonly Aufgabe[], jetzt: Date, fachReihenfolge: readonly string[]): Record<OrdnerArt, Gruppe[]> {
  const offen = aufgaben.filter((a) => istOffen(a) && !istUeberfaellig(a, jetzt));
  const sortiert = (liste: Aufgabe[]) => [{ fachId: null, aufgaben: nachDringlichkeit(liste, jetzt, aufgaben) }];
  const ueberfaellig = ansichtInhalt("ueberfaellig", aufgaben, jetzt, fachReihenfolge);
  return {
    abgaben: sortiert(offen.filter((a) => a.art === "ABGABE")),
    pruefungen: sortiert(offen.filter((a) => a.art === "PRUEFUNG")),
    aufgaben: fachOrdnerNachDringlichkeit(nachDringlichkeit(offen.filter((a) => a.art === "AUFGABE" && !istInInbox(a, jetzt)), jetzt, aufgaben)),
    inbox: sortiert(aufgaben.filter((a) => istInInbox(a, jetzt))),
    ueberfaellig,
    erledigt: ansichtInhalt("erledigt", aufgaben, jetzt, fachReihenfolge),
  };
}
