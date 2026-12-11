import { test } from "node:test";
import assert from "node:assert/strict";
import { fokusMinutenJeAufgabe, zeitVergleichText } from "./fokus-zeit.ts";

test("Fokusminuten: eigene Sitzungen je Aufgabe, direkte Unteraufgaben zählen mit", () => {
  const m = fokusMinutenJeAufgabe(
    [
      { aufgabe_typ: "todo", aufgabe_id: "t1", dauer_minuten: 25 },
      { aufgabe_typ: "todo", aufgabe_id: "t1", dauer_minuten: 25 },
      { aufgabe_typ: "todo", aufgabe_id: "t2", dauer_minuten: 10 },
      { aufgabe_typ: "deadline", aufgabe_id: "d2", dauer_minuten: 30 },
      { aufgabe_typ: "deadline", aufgabe_id: "d3", dauer_minuten: 15 },
      { aufgabe_typ: null, aufgabe_id: null, dauer_minuten: 50 },
    ],
    [{ id: "t1" }, { id: "t2", parent_id: "t1" }],
    [
      { id: "d1", parent_deadline_id: null, pruefung_id: null, todo_id: null },
      { id: "d2", parent_deadline_id: "d1", pruefung_id: null, todo_id: null },
      { id: "d3", parent_deadline_id: null, pruefung_id: "p1", todo_id: null },
    ],
  );
  assert.equal(m.get("todo:t1"), 60);
  assert.equal(m.get("todo:t2"), 10);
  assert.equal(m.get("deadline:d1"), 30);
  assert.equal(m.get("pruefung:p1"), 15);
  assert.equal(m.get("deadline:d3"), 15);
  assert.equal(m.size, 6);
});

test("Text geschätzt gegen echt", () => {
  assert.equal(zeitVergleichText(180, 80), "1 h 20 min von 3 h");
  assert.equal(zeitVergleichText(180, 0), "3 h geschätzt");
  assert.equal(zeitVergleichText(null, 45), "45 min Fokus");
  assert.equal(zeitVergleichText(null, 0), null);
  assert.equal(zeitVergleichText(60, 90), "1 h 30 min von 1 h");
});
