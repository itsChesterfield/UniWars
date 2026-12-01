import { test } from "node:test";
import assert from "node:assert/strict";
import { dauerKurz, minutenAm, morgenSatz, tagesStand } from "./hub-tagesbogen.ts";

test("tagesStand: Prüfungen zählen nicht, geschafft erst bei allen", () => {
  const e = [
    { id: "a", quelle: "deadline" as const },
    { id: "b", quelle: "todo" as const },
    { id: "p", quelle: "pruefung" as const },
  ];
  assert.deepEqual(tagesStand(e, { a: true }), { erledigt: 1, gesamt: 2, anteil: 0.5, geschafft: false });
  assert.equal(tagesStand(e, { a: true, b: true }).geschafft, true);
  assert.equal(tagesStand([{ id: "p", quelle: "pruefung" }], {}).geschafft, false);
});

test("minutenAm: nur der Tag in Berlin", () => {
  const s = [
    { start: "2026-12-01T08:00:00Z", dauer_minuten: 25 },
    { start: "2026-11-30T23:30:00Z", dauer_minuten: 50 },
    { start: "2026-11-30T22:30:00Z", dauer_minuten: 10 },
  ];
  assert.equal(minutenAm(s, "2026-12-01"), 75);
});

test("dauerKurz", () => {
  assert.equal(dauerKurz(45), "45 min");
  assert.equal(dauerKurz(145), "2 h 25");
  assert.equal(dauerKurz(120), "2 h");
});

test("morgenSatz: frühester Termin, sonst ein ruhiger Satz", () => {
  assert.equal(morgenSatz([{ titel: "Statistik", uhr: "14:00", von: 14, art: "stunde" }, { titel: "Exposé", uhr: "09:00", von: 9, art: "frist" }]), "Abgabe Exposé, um 09:00 Uhr.");
  assert.match(morgenSatz([]), /noch nichts/);
});
