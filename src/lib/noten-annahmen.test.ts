import { test } from "node:test";
import assert from "node:assert/strict";
import { hoechstens, mitAnnahmen, skalaLage, startAnnahme } from "./noten-annahmen.ts";

// Beispiel aus dem Konzept: Klinische 6 ECTS (Hausarbeit 2,3 zu 40, Klausur offen zu 60), Methoden 5 ECTS 1,5, Entwicklung 4 ECTS Referat offen
const N = [
  { id: "h", fach_id: "k", wert: 2.3, gewicht: 40 },
  { id: "kl", fach_id: "k", wert: null, gewicht: 60 },
  { id: "m", fach_id: "m", wert: 1.5, gewicht: 1 },
  { id: "r", fach_id: "e", wert: null, gewicht: 1 },
];
const ECTS: Record<string, number> = { k: 6, m: 5, e: 4 };
const ects = (id: string) => ECTS[id];

test("mitAnnahmen: offene Noten zählen mit ihrer Annahme", () => {
  // Klinische: (2,3*40 + 2,0*60)/100 = 2,12 -> 2,1; Entwicklung 1,7; Gesamt (2,1*6 + 1,5*5 + 1,7*4)/15 = 1,793 -> 1,7
  assert.equal(mitAnnahmen(N, { kl: 2.0, r: 1.7 }, ects), 1.7);
  // Ohne Annahmen zählen nur fertige Module (Klinische 2,3 aus der Hausarbeit, Methoden 1,5)
  assert.equal(mitAnnahmen(N, {}, ects), 1.9);
});

test("hoechstens: schlechteste Klausurnote für das Ziel", () => {
  const r = hoechstens(N, { kl: 2.0, r: 1.7 }, "kl", 1.7, ects);
  assert.equal(r.art, "note");
  if (r.art === "note") {
    assert.ok(mitAnnahmen(N, { kl: r.wert, r: 1.7 }, ects)! <= 1.7);
    assert.ok(mitAnnahmen(N, { kl: r.wert + 0.1, r: 1.7 }, ects)! > 1.7);
  }
});

test("hoechstens: sicher und unmöglich", () => {
  assert.deepEqual(hoechstens(N, { kl: 2, r: 1.7 }, "kl", 3.0, ects), { art: "sicher" });
  assert.deepEqual(hoechstens(N, { kl: 2, r: 4 }, "kl", 1.3, ects), { art: "unmoeglich" });
});

test("startAnnahme und skalaLage", () => {
  assert.equal(startAnnahme(null, 1.83), 1.8);
  assert.equal(startAnnahme(5, null), 4);
  assert.equal(startAnnahme(undefined, undefined), 2);
  assert.equal(skalaLage(1), 0);
  assert.equal(skalaLage(4), 1);
  assert.equal(skalaLage(2.5), 0.5);
});
