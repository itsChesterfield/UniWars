import { test } from "node:test";
import assert from "node:assert/strict";
import { absatzFuerMarke, markeImTeil, markenLesen, wellePlus } from "./marken.ts";

test("markeImTeil: alle 10 Minuten ein neuer Teil", () => {
  assert.deepEqual(markeImTeil(65), { teil: 1, sekunde: 65 });
  assert.deepEqual(markeImTeil(610), { teil: 2, sekunde: 10 });
});

test("absatzFuerMarke: letzter Absatz, der vor der Marke beginnt", () => {
  const a = [
    { teil: 1, start: 0 },
    { teil: 1, start: 120 },
    { teil: 1, start: 260 },
    { teil: 2, start: 0 },
  ];
  assert.equal(absatzFuerMarke(a, 200), 1);
  assert.equal(absatzFuerMarke(a, 260), 2);
  assert.equal(absatzFuerMarke(a, 605), 3);
  assert.equal(absatzFuerMarke([{ teil: 1, start: null }], 30), 0);
  assert.equal(absatzFuerMarke([], 30), -1);
});

test("markenLesen und wellePlus", () => {
  assert.deepEqual(markenLesen("[12, -1, \"x\", 30.5]"), [12, 30.5]);
  assert.deepEqual(markenLesen("kaputt"), []);
  assert.deepEqual(wellePlus([0.1, 0.2], 2, 2), [0.2, 1]);
});
