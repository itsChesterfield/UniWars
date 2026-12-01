import { test } from "node:test";
import assert from "node:assert/strict";
import { ablegeZiel } from "./ablege-ziel.ts";

test("ablegeZiel: von Mitte zu Mitte, auf Zielbreite verkleinert", () => {
  const r = ablegeZiel({ left: 0, top: 0, width: 400, height: 40 }, { left: 500, top: 300, width: 100, height: 20 });
  assert.deepEqual(r, { dx: 350, dy: 290, skala: 0.25 });
});

test("ablegeZiel: wird nie größer und nie kleiner als 0,18", () => {
  assert.equal(ablegeZiel({ left: 0, top: 0, width: 100, height: 10 }, { left: 0, top: 0, width: 400, height: 10 }).skala, 1);
  assert.equal(ablegeZiel({ left: 0, top: 0, width: 1000, height: 10 }, { left: 0, top: 0, width: 10, height: 10 }).skala, 0.18);
});

test("ablegeZiel: leere Quelle bleibt bei Skala 1", () => {
  assert.equal(ablegeZiel({ left: 0, top: 0, width: 0, height: 0 }, { left: 10, top: 10, width: 10, height: 10 }).skala, 1);
});
