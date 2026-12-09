import { test } from "node:test";
import assert from "node:assert/strict";
import { bandOben, fuenfWerktage, jetztImBand, zeitSpanne } from "./termine-zeitband.ts";

const leer = { stundenplan: [], deadlines: [], pruefungen: [], fachName: () => null };

test("fuenfWerktage: immer Montag bis Freitag der laufenden Woche", () => {
  // Donnerstag, 3.12.2026
  const tage = fuenfWerktage(leer, new Date("2026-12-03T10:00:00Z"));
  assert.deepEqual(tage.map((t) => t.kurz), ["Mo", "Di", "Mi", "Do", "Fr"]);
  assert.equal(tage[0].datum, "2026-11-30");
  assert.equal(tage[3].heute, true);
});

test("fuenfWerktage: am Wochenende die nächste Woche", () => {
  for (const tag of ["2026-12-05T10:00:00Z", "2026-12-06T10:00:00Z"]) {
    const tage = fuenfWerktage(leer, new Date(tag));
    assert.deepEqual(tage.map((t) => t.datum), ["2026-12-07", "2026-12-08", "2026-12-09", "2026-12-10", "2026-12-11"]);
    assert.ok(tage.every((t) => !t.heute));
  }
});

test("bandOben, jetztImBand, zeitSpanne", () => {
  assert.deepEqual(bandOben(10, 11.5), { oben: 16.67, hoehe: 12.5 });
  assert.deepEqual(bandOben(23, 23.5), { oben: 94, hoehe: 6 });
  assert.equal(jetztImBand(14), 0.5);
  assert.equal(jetztImBand(21), null);
  assert.equal(zeitSpanne(8.25, 9.75), "08:15 bis 09:45");
});
