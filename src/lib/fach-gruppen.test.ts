import { test } from "node:test";
import assert from "node:assert/strict";
import { nachFachGruppieren } from "./fach-gruppen.ts";

const faecher = [
  { id: "a", name: "Statistik", farbe: null },
  { id: "b", name: "Diagnostik", farbe: "#123456" },
  { id: "c", name: "Leer", farbe: null },
];

test("Gruppen folgen der Reihenfolge der Fächer, ohne Fach zuletzt, leere fallen weg", () => {
  const e = [
    { n: 1, f: "b" },
    { n: 2, f: null },
    { n: 3, f: "a" },
    { n: 4, f: "b" },
  ];
  const g = nachFachGruppieren(e, (x) => x.f, faecher);
  assert.deepEqual(
    g.map((x) => [x.fach?.id ?? null, x.eintraege.map((y) => y.n)]),
    [
      ["a", [3]],
      ["b", [1, 4]],
      [null, [2]],
    ],
  );
});

test("Ein archiviertes Fach (nicht in der Liste) landet bei ohne Fach", () => {
  const g = nachFachGruppieren([{ f: "alt" }], (x) => x.f, faecher);
  assert.equal(g.length, 1);
  assert.equal(g[0].fach, null);
});

test("Keine Einträge, keine Gruppen", () => {
  assert.deepEqual(nachFachGruppieren([], () => null, faecher), []);
});
