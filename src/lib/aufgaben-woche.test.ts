import { test } from "node:test";
import assert from "node:assert/strict";
import { tagesBeginn, wochenPunkte } from "./aufgaben-woche.ts";

const jetzt = new Date("2026-12-01T11:00:00Z"); // 12:00 in Berlin

test("tagesBeginn: Mitternacht in Berlin", () => {
  assert.equal(new Date(tagesBeginn(jetzt)).toISOString(), "2026-11-30T23:00:00.000Z");
});

test("wochenPunkte: Lage, Farbe und Grenzen", () => {
  const { punkte, jetztLage } = wochenPunkte(
    [
      { id: "a", typ: "deadline", titel: "alt", wann: "2026-11-18T10:00:00Z" },
      { id: "b", typ: "deadline", titel: "heute", wann: "2026-12-01T22:59:00Z" },
      { id: "c", typ: "pruefung", titel: "Do", wann: "2026-12-03T08:00:00Z" },
      { id: "d", typ: "todo", titel: "weit", wann: "2026-12-20T08:00:00Z" },
    ],
    jetzt,
  );
  assert.deepEqual(punkte.map((p) => [p.id, p.art]), [["a", "ueberfaellig"], ["b", "bald"], ["c", "still"]]);
  assert.equal(punkte[0].lage, 0);
  assert.ok(Math.abs(jetztLage - 0.5 / 7) < 1e-9);
});
