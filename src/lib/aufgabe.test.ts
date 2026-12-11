import { test } from "node:test";
import assert from "node:assert/strict";
import { ausDeadline, ausPruefung, ausTodo, fortschrittProzent, unteraufgabenZaehlen } from "./aufgabe.ts";

const deadline = {
  id: "d1", titel: "Hausarbeit", fach_id: "f1", faellig_am: "2027-01-20T11:00:00Z", typ: "ABGABE", erledigt: false,
  wiederhol_regel: null, todo_id: null, pruefung_id: null, parent_deadline_id: null, erstellt_am: "2026-12-11T10:00:00Z",
};

test("ausTodo: Art Aufgabe, Fälligkeit wird zu fertigBis", () => {
  const a = ausTodo({
    id: "t1", titel: "Skript lesen", fach_id: null, prioritaet: "HOCH", erledigt: false,
    erstellt_am: "2026-12-01T10:00:00Z", parent_id: null, faellig_am: null, bearbeitung_von: "2026-12-14", zeitschaetzung_min: 90,
  }, { unteraufgaben: { gesamt: 3, erledigt: 1 } });
  assert.equal(a.art, "AUFGABE");
  assert.equal(a.quelle, "todo");
  assert.equal(a.wichtigkeit, "HOCH");
  assert.equal(a.fertigBis, null);
  assert.equal(a.bearbeitungVon, "2026-12-14");
  assert.equal(a.bearbeitungBis, null);
  assert.equal(a.zeitschaetzungMin, 90);
  assert.deepEqual(a.unteraufgaben, { gesamt: 3, erledigt: 1 });
  assert.equal(a.istUnteraufgabe, false);
  assert.equal(ausTodo({ ...{ id: "t2", titel: "x", fach_id: null, prioritaet: "MITTEL", erledigt: false, erstellt_am: "", faellig_am: null }, parent_id: "t1" }).istUnteraufgabe, true);
});

test("ausDeadline: ABGABE wird Abgabe mit Note, andere Typen werden Aufgabe", () => {
  const a = ausDeadline(deadline, { note: { id: "n1", wert: null, gewicht: 40 } });
  assert.equal(a.art, "ABGABE");
  assert.equal(a.gewichtung, 40);
  assert.equal(a.note, null);
  assert.equal(a.noteId, "n1");
  assert.equal(a.wichtigkeit, "MITTEL", "Altdaten ohne prioritaet");
  const frist = ausDeadline({ ...deadline, typ: "FRIST" }, { note: { id: "n1", wert: 2, gewicht: 40 } });
  assert.equal(frist.art, "AUFGABE");
  assert.equal(frist.gewichtung, null, "nur Abgaben tragen eine Note");
  assert.equal(frist.deadlineTyp, "FRIST");
  assert.equal(ausDeadline({ ...deadline, todo_id: "t1" }).istUnteraufgabe, true);
  assert.equal(ausDeadline({ ...deadline, pruefung_id: "p1" }).istUnteraufgabe, true);
  assert.equal(ausDeadline({ ...deadline, parent_deadline_id: "d0" }).istUnteraufgabe, true);
});

test("ausPruefung: Art Prüfung, erledigt sobald ein Ergebnis da ist", () => {
  const p = { id: "p1", titel: "Klausur", fach_id: "f1", datum: "2027-02-10T08:00:00Z", raum: "H1", status: "ANSTEHEND", dauer_minuten: 90 };
  const a = ausPruefung(p, { note: { id: "n2", wert: 1.7, gewicht: 60 } });
  assert.equal(a.art, "PRUEFUNG");
  assert.equal(a.fertigBis, p.datum);
  assert.equal(a.raum, "H1");
  assert.equal(a.gewichtung, 60);
  assert.equal(a.note, 1.7);
  assert.equal(a.erledigt, false);
  assert.equal(ausPruefung({ ...p, status: "BESTANDEN" }).erledigt, true);
});

test("fortschrittProzent und unteraufgabenZaehlen", () => {
  assert.equal(fortschrittProzent({ gesamt: 5, erledigt: 3 }), 60);
  assert.equal(fortschrittProzent({ gesamt: 0, erledigt: 0 }), null);
  const karte = unteraufgabenZaehlen([
    { eltern: "a", erledigt: true }, { eltern: "a", erledigt: false }, { eltern: null, erledigt: true }, { eltern: "b", erledigt: false },
  ]);
  assert.deepEqual(karte.get("a"), { gesamt: 2, erledigt: 1 });
  assert.deepEqual(karte.get("b"), { gesamt: 1, erledigt: 0 });
  assert.equal(karte.size, 2);
});
