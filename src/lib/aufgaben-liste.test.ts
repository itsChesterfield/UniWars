import { test } from "node:test";
import assert from "node:assert/strict";
import { aufgabenAusZeilen, ansichtInhalt, ansichtZahlen, blockAbgabenPruefungen, nachFachGruppieren, ordnerInhalt, BLOCK_HOECHSTENS, ORDNER } from "./aufgaben-liste.ts";

const jetzt = new Date("2026-12-16T11:00:00Z"); // Mi 12:00 Berlin

const todo = (teil: Record<string, unknown>) => ({
  id: "t", titel: "To-do", fach_id: "f1", prioritaet: "MITTEL" as const, erledigt: false, erstellt_am: "2026-12-10T10:00:00Z",
  parent_id: null, faellig_am: null, bearbeitung_von: "2026-12-14", bearbeitung_bis: "2026-12-18", erledigt_am: null, ...teil,
});
const deadline = (teil: Record<string, unknown>) => ({
  id: "d", titel: "Deadline", fach_id: "f1", faellig_am: "2026-12-20T12:00:00Z", typ: "ABGABE", erledigt: false, wiederhol_regel: null,
  todo_id: null, pruefung_id: null, parent_deadline_id: null, erstellt_am: "2026-12-10T10:00:00Z", erledigt_am: null, ...teil,
});
const pruefung = (teil: Record<string, unknown>) => ({
  id: "p", titel: "Klausur", fach_id: "f2", datum: "2027-02-10T08:00:00Z", raum: null, status: "ANSTEHEND", dauer_minuten: 90, ...teil,
});

test("aufgabenAusZeilen: Unteraufgaben, Noten und sichtbare Eltern", () => {
  const liste = aufgabenAusZeilen({
    todos: [todo({ id: "t1" }), todo({ id: "t2", parent_id: "t1", erledigt: true }), todo({ id: "t3", parent_id: "fremd" })],
    deadlines: [deadline({ id: "d1" }), deadline({ id: "d2", todo_id: "t1", typ: "FRIST" }), deadline({ id: "d3", pruefung_id: "p1", typ: "FRIST" })],
    pruefungen: [pruefung({ id: "p1" })],
    noten: [{ id: "n1", wert: null, gewicht: 60, pruefung_id: "p1" }, { id: "n2", wert: 2.3, gewicht: 40, pruefung_id: null, deadline_id: "d1" }],
  });
  const finde = (id: string) => liste.find((a) => a.id === id)!;
  assert.deepEqual(finde("t1").unteraufgaben, { gesamt: 2, erledigt: 1 });
  assert.equal(finde("t2").istUnteraufgabe, true);
  assert.equal(finde("t3").istUnteraufgabe, false, "Eltern nicht sichtbar: eigene Aufgabe");
  assert.equal(finde("d2").istUnteraufgabe, true);
  assert.deepEqual(finde("p1").unteraufgaben, { gesamt: 1, erledigt: 0 });
  assert.equal(finde("p1").gewichtung, 60);
  assert.equal(finde("d1").note, 2.3);
  assert.equal(finde("d1").gewichtung, 40);
});

test("Fester Block: nur Abgaben und Prüfungen der nächsten 14 Tage", () => {
  const liste = aufgabenAusZeilen({
    todos: [todo({ id: "t1", faellig_am: "2026-12-17T12:00:00Z" })],
    deadlines: [deadline({ id: "bald" }), deadline({ id: "spaet", faellig_am: "2027-01-20T12:00:00Z" }), deadline({ id: "frist", typ: "FRIST" })],
    pruefungen: [pruefung({ id: "p1", datum: "2026-12-22T08:00:00Z" })],
    noten: [],
  });
  assert.deepEqual(blockAbgabenPruefungen(liste, jetzt).map((a) => a.id).sort(), ["bald", "p1"]);
  assert.equal(BLOCK_HOECHSTENS, 5);
});

test("Ansichten: Dringlichkeit ohne Block und ohne Überfälliges, Inbox, Überfällig, Erledigt", () => {
  const liste = aufgabenAusZeilen({
    todos: [
      todo({ id: "normal", faellig_am: "2026-12-19T12:00:00Z" }),
      todo({ id: "inbox", fach_id: null }),
      todo({ id: "alt", faellig_am: "2026-12-10T12:00:00Z" }),
      todo({ id: "fertig", erledigt: true, erledigt_am: "2026-12-15T10:00:00Z" }),
      todo({ id: "fertigAlt", erledigt: true, erledigt_am: "2026-12-11T10:00:00Z" }),
    ],
    deadlines: [deadline({ id: "abgabe" })],
    pruefungen: [],
    noten: [],
  });
  const ids = (ansicht: Parameters<typeof ansichtInhalt>[0]) => ansichtInhalt(ansicht, liste, jetzt, ["f1"]).flatMap((g) => g.aufgaben.map((a) => a.id)).sort();
  assert.deepEqual(ids("dringlichkeit"), ["inbox", "normal"]);
  assert.deepEqual(ids("fach"), ["abgabe", "inbox", "normal"]);
  assert.deepEqual(ids("inbox"), ["inbox"], "nur Aufgaben ohne Fach oder Endpunkt, keine Abgaben");
  assert.deepEqual(ids("ueberfaellig"), ["alt"]);
  assert.deepEqual(ids("erledigt"), ["fertig"]);
  assert.deepEqual(ansichtZahlen(liste, jetzt), { dringlichkeit: 3, fach: 3, inbox: 1, ueberfaellig: 1, erledigt: 1 });
});

test("nachFachGruppieren: Reihenfolge der Fächer, ohne Fach zuletzt, leere Gruppen fallen weg", () => {
  const liste = aufgabenAusZeilen({
    todos: [todo({ id: "a", fach_id: "f2" }), todo({ id: "b", fach_id: null }), todo({ id: "c", fach_id: "f1" }), todo({ id: "d", fach_id: "geloescht" })],
    deadlines: [], pruefungen: [], noten: [],
  });
  const gruppen = nachFachGruppieren(liste, ["f1", "f2", "f3"]);
  assert.deepEqual(gruppen.map((g) => [g.fachId, g.aufgaben.map((a) => a.id)]), [["f1", ["c"]], ["f2", ["a"]], [null, ["b", "d"]]]);
});

test("Ordner: jede Aufgabe genau einmal, Abgaben und Prüfungen nie in der Inbox", () => {
  const alle = aufgabenAusZeilen({
    todos: [
      todo({ id: "t1", faellig_am: "2026-12-19T12:00:00Z" }),
      todo({ id: "t2", fach_id: null }),
      todo({ id: "t5" }),
      todo({ id: "t6", fach_id: "f2", faellig_am: "2026-12-18T12:00:00Z" }),
      todo({ id: "t3", erledigt: true, erledigt_am: "2026-12-15T10:00:00Z" }),
      todo({ id: "t4", bearbeitung_von: "2026-12-01", bearbeitung_bis: "2026-12-05" }),
    ],
    deadlines: [deadline({ id: "d1" }), deadline({ id: "d2", typ: "FRIST", fach_id: null })],
    pruefungen: [pruefung({ id: "p1" })],
    noten: [],
  });
  const o = ordnerInhalt(alle, jetzt, ["f1", "f2"]);
  const ids = (k: keyof typeof o) => o[k].flatMap((g) => g.aufgaben.map((a) => a.id)).sort();
  assert.deepEqual(ids("abgaben"), ["d1"]);
  assert.deepEqual(ids("pruefungen"), ["p1"]);
  assert.deepEqual(ids("aufgaben"), ["t1", "t6"]);
  assert.deepEqual(o.aufgaben.map((g) => g.fachId), ["f1", "f2"], "Aufgaben liegen in Fach-Ordnern, Reihenfolge der Fächer");
  assert.deepEqual(ids("inbox"), ["d2", "t2", "t5"], "ohne Fach oder ohne Endpunkt");
  assert.deepEqual(ids("ueberfaellig"), ["t4"]);
  assert.deepEqual(ids("erledigt"), ["t3"]);
  assert.equal(ORDNER.length, 6);
});
