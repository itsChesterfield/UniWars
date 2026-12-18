import { test } from "node:test";
import assert from "node:assert/strict";
import { fehlgeschlagenZurueck } from "./speicher-zurueck.ts";

type D = { absaetze: string; titel: string };

test("ohne neueren Versuch kommt alles zurück", () => {
  const letzter = new Map([["absaetze", 1]]);
  assert.deepEqual(fehlgeschlagenZurueck<D>({ absaetze: "A" }, 1, letzter, {}), { absaetze: "A" });
});

test("A scheitert, nachdem B schon unterwegs ist: A kommt nicht zurück", () => {
  const letzter = new Map([["absaetze", 2]]);
  assert.deepEqual(fehlgeschlagenZurueck<D>({ absaetze: "A" }, 1, letzter, {}), {});
});

test("neuere Eingabe in der Warteschlange gewinnt, andere Felder bleiben", () => {
  const letzter = new Map([["absaetze", 1], ["titel", 1]]);
  assert.deepEqual(fehlgeschlagenZurueck<D>({ absaetze: "A", titel: "T" }, 1, letzter, { absaetze: "C" }), { titel: "T" });
});
