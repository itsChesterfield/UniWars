import { test } from "node:test";
import assert from "node:assert/strict";
import { folienLesen, probeStand, zeitLesen, zeitText } from "./folien.ts";

test("folienLesen: Ziel und Probe in Sekunden, Unsinn wird null", () => {
  const [f] = folienLesen([{ id: "a", layout: "TEXT", titel: "T", ziel: 90.4, probe: -3 }]);
  assert.equal(f.ziel, 90);
  assert.equal(f.probe, null);
  assert.equal(folienLesen([{ id: "b", layout: "TEXT", ziel: 99999 }])[0].ziel, 3600);
});

test("probeStand: Summen und zu lange Folien (ein Viertel über Ziel)", () => {
  const f = (id: string, ziel: number | null, probe: number | null) => ({ id, layout: "TEXT" as const, titel: "", text: "", text2: "", bild: null, ziel, probe });
  const s = probeStand([f("a", 90, 80), f("b", 180, 290), f("c", 120, 150), f("d", null, 30)]);
  assert.deepEqual(s, { ziel: 390, probe: 550, zuLang: ["b"], gemessen: true });
});

test("zeitText und zeitLesen", () => {
  assert.equal(zeitText(150), "2:30");
  assert.equal(zeitText(null), "0:00");
  assert.equal(zeitLesen("2:30"), 150);
  assert.equal(zeitLesen("2,5"), 150);
  assert.equal(zeitLesen("150"), 150);
  assert.equal(zeitLesen(""), null);
  assert.equal(zeitLesen("abc"), null);
});
