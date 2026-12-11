import { test } from "node:test";
import assert from "node:assert/strict";
import { ausDeadline, ausPruefung, ausTodo } from "../aufgabe.ts";
import { kiAufgaben } from "./aufgaben-lage.ts";

const JETZT = new Date("2026-12-11T09:00:00Z");
const namen = (id: string | null) => (id === "f1" ? "Analysis" : null);

const abgabe = ausDeadline(
  { id: "d1", titel: "Blatt 8", fach_id: "f1", faellig_am: "2026-12-12T13:00:00Z", typ: "ABGABE", erledigt: false, wiederhol_regel: null, todo_id: null, pruefung_id: null, parent_deadline_id: null, bearbeitung_von: "2026-12-10", bearbeitung_bis: "2026-12-12" },
  { note: { id: "n1", wert: null, gewicht: 20 }, unteraufgaben: { gesamt: 2, erledigt: 1 } },
);
const klausur = ausPruefung({ id: "p1", titel: "Klausur", fach_id: "f1", datum: "2027-02-10T08:00:00Z", raum: null, status: "ANSTEHEND", dauer_minuten: 90 });
const inbox = ausTodo({ id: "t1", titel: "Skript lesen", fach_id: null, prioritaet: "NIEDRIG", erledigt: false, erstellt_am: "2026-12-01T10:00:00Z", parent_id: null, faellig_am: null });
const erledigt = ausTodo({ id: "t2", titel: "Fertig", fach_id: "f1", prioritaet: "HOCH", erledigt: true, erstellt_am: "2026-12-01T10:00:00Z", parent_id: null, faellig_am: null });

test("KI-Aufgaben: offene Hauptaufgaben nach Dringlichkeit mit neuen Feldern", () => {
  const liste = kiAufgaben([inbox, klausur, abgabe, erledigt], JETZT, namen);
  assert.equal(liste[0].id, "d1");
  assert.equal(liste.length, 3);
  const a = liste[0];
  assert.equal(a.art, "Abgabe");
  assert.equal(a.fach, "Analysis");
  assert.equal(a.gewichtung_prozent, 20);
  assert.equal(a.bearbeitung, "2026-12-10 bis 2026-12-12");
  assert.equal(a.unteraufgaben, "1 von 2");
  assert.equal(liste.find((x) => x.id === "t1")?.inbox, true);
  for (let i = 1; i < liste.length; i++) assert.ok(liste[i - 1].dringlichkeit >= liste[i].dringlichkeit);
});

test("KI-Aufgaben: Filter nach Fach, Art und Anzahl", () => {
  assert.deepEqual(kiAufgaben([inbox, klausur, abgabe], JETZT, namen, { fachId: "f1" }).map((a) => a.id).sort(), ["d1", "p1"]);
  assert.deepEqual(kiAufgaben([inbox, klausur, abgabe], JETZT, namen, { art: "PRUEFUNG" }).map((a) => a.id), ["p1"]);
  assert.equal(kiAufgaben([inbox, klausur, abgabe], JETZT, namen, { max: 1 }).length, 1);
});
