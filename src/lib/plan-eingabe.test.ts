import { test } from "node:test";
import assert from "node:assert/strict";
import { eingabeLesen } from "./eingabe.ts";
import { alsPlanBlock, aufgabeVorschlagen, type PlanAufgabe } from "./plan-eingabe.ts";

// Freitag, 4. Dezember 2026, 12:20 Uhr in Berlin
const jetzt = new Date("2026-12-04T11:20:00Z");
const faecher = [{ id: "st", name: "Statistik" }];
const plan = (t: string) => alsPlanBlock(eingabeLesen(t, { faecher, jetzt }), jetzt);

test("morgen 14 Uhr: eine Stunde ab 14:00", () => {
  assert.deepEqual(plan("morgen 14 Uhr Statistik lernen"), { datum: "2026-12-05", von: "14:00", dauerMin: 60, titel: "Statistik lernen", fachId: "st" });
});

test("Montag 10 bis 12 mit Abgabewort wird Arbeitszeit, nicht Frist", () => {
  assert.deepEqual(plan("Montag 10 bis 12 Hausarbeit"), { datum: "2026-12-07", von: "10:00", dauerMin: 120, titel: "Hausarbeit", fachId: null });
});

test("Dauer aus dem Text", () => {
  assert.equal(plan("morgen 9 Uhr Lesen 90 Min.")?.dauerMin, 90);
});

test("kein Block ohne Uhrzeit, für Prüfungen, Abgaben ohne Spanne und zu weit voraus", () => {
  assert.equal(plan("morgen Statistik lernen"), null);
  assert.equal(plan("Klausur Statistik morgen 10 Uhr"), null);
  assert.equal(plan("Abgabe Statistik morgen 12 Uhr"), null);
  assert.equal(plan("24.12. 10 Uhr Statistik lernen"), null);
});

test("Aufgabe vorschlagen: Wortanfang und Fach", () => {
  const aufgaben: PlanAufgabe[] = [
    { typ: "todo", id: "1", titel: "Einkaufen", fachId: null },
    { typ: "deadline", id: "2", titel: "Statistik Übungsblatt 7", fachId: "st" },
    { typ: "todo", id: "3", titel: "Hausarbeit Gliederung", fachId: null },
  ];
  assert.equal(aufgabeVorschlagen("Statistik lernen", "st", aufgaben)?.id, "2");
  assert.equal(aufgabeVorschlagen("Hausarbeit", null, aufgaben)?.id, "3");
  assert.equal(aufgabeVorschlagen("lernen", null, aufgaben), null, "Füllwörter allein reichen nicht");
  assert.equal(aufgabeVorschlagen("Joggen", null, aufgaben), null);
});
