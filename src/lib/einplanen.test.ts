import { test } from "node:test";
import assert from "node:assert/strict";
import { bestandenImSemester, bestandenSatz, einplanZeit, eingeplanteAufgaben, ergebnisOffen, ohneUhrzeit, semesterBeginn } from "./einplanen.ts";

// Sonntag, 6. Dezember 2026, 12:50 Uhr in Berlin
const JETZT = new Date("2026-12-06T11:50:00Z");
const todo = (id: string, faellig: string | null, extra = {}) => ({ id, titel: `Aufgabe ${id}`, fach_id: "f1", faellig_am: faellig, erledigt: false, parent_id: null, ...extra });

test("Einplanen: Beginn der Lücke, frühestens jetzt, auf die Viertelstunde", () => {
  assert.equal(einplanZeit(13, JETZT), "2026-12-06T12:00:00.000Z");
  assert.equal(einplanZeit(12, JETZT), "2026-12-06T12:00:00.000Z", "Lücke hat schon begonnen: ab 13:00, nicht in der Vergangenheit");
  assert.equal(einplanZeit(17.5, JETZT), "2026-12-06T16:30:00.000Z");
  assert.equal(ohneUhrzeit("2026-12-06T22:59:00Z"), true);
  assert.equal(ohneUhrzeit("2026-12-05T23:00:00Z"), true);
  assert.equal(ohneUhrzeit("2026-12-06T14:00:00Z"), false);
});

test("Eingeplante Aufgaben stehen als Block im Tag, ganztägige nicht", () => {
  const b = eingeplanteAufgaben([todo("a", "2026-12-06T14:00:00Z"), todo("b", "2026-12-06T22:59:00Z"), todo("c", "2026-12-07T14:00:00Z"), todo("d", "2026-12-06T15:00:00Z", { erledigt: true })], JETZT);
  assert.deepEqual(b.map((x) => [x.id, x.von, x.bis, x.ort]), [["a", 15, 16, ""]]);
});

test("Ergebnis offen und bestanden in diesem Semester", () => {
  const p = (id: string, datum: string, status = "ANSTEHEND") => ({ id, titel: id, datum, fach_id: "f1", status });
  const liste = [p("gestern", "2026-12-05T09:00:00Z"), p("heute-frueh", "2026-12-06T10:00:00Z"), p("alt", "2026-09-01T09:00:00Z"), p("bald", "2026-12-10T09:00:00Z"), p("gut", "2026-11-20T09:00:00Z", "BESTANDEN"), p("sose", "2026-07-20T09:00:00Z", "BESTANDEN")];
  assert.deepEqual(ergebnisOffen(liste, JETZT).map((x) => x.id), ["gestern"], "erst drei Stunden nach Beginn, höchstens 60 Tage zurück");
  assert.deepEqual(bestandenImSemester(liste, JETZT).map((x) => x.id), ["gut"]);
  assert.equal(semesterBeginn(new Date("2027-02-01T12:00:00Z")).toISOString(), "2026-09-30T22:00:00.000Z");
  assert.equal(semesterBeginn(new Date("2027-05-01T12:00:00Z")).toISOString(), "2027-03-31T22:00:00.000Z");
});

test("Zusammenfassung nach Bestanden nennt nur echte Lernzeit", () => {
  const s = [{ start: "2026-11-01T10:00:00Z", dauer_minuten: 300, fach_id: "f1" }, { start: "2026-11-02T10:00:00Z", dauer_minuten: 260, fach_id: "f1" }, { start: "2026-11-02T10:00:00Z", dauer_minuten: 90, fach_id: "f2" }];
  assert.equal(bestandenSatz("Statistik", "f1", s, JETZT), "Statistik bestanden. Dafür hast du in diesem Semester 9 Std. 20 Min. gelernt.");
  assert.equal(bestandenSatz("Statistik", "f3", s, JETZT), "Statistik bestanden.");
});

test("Einplanen verwendet die Berliner Zielzeit auch an beiden Zeitumstellungen", () => {
  assert.equal(einplanZeit(14, new Date("2026-03-29T09:00Z")), "2026-03-29T12:00:00.000Z");
  assert.equal(einplanZeit(14, new Date("2026-10-25T09:00Z")), "2026-10-25T13:00:00.000Z");
  assert.equal(einplanZeit(2.5, new Date("2026-03-29T00:00Z")), "2026-03-29T01:30:00.000Z");
  assert.equal(einplanZeit(2.5, new Date("2026-10-25T00:10Z")), "2026-10-25T00:30:00.000Z");
  assert.equal(einplanZeit(2.5, new Date("2026-10-25T01:10Z")), "2026-10-25T01:30:00.000Z");
});
