import { test } from "node:test";
import assert from "node:assert/strict";
import { bandOben, fuenfWerktage, jetztImBand, zeitSpanne } from "./termine-zeitband.ts";

const leer = { stundenplan: [], deadlines: [], pruefungen: [], fachName: () => null };

test("fuenfWerktage: ab heute, ohne Wochenende, über die Woche hinaus", () => {
  // Donnerstag, 3.12.2026
  const tage = fuenfWerktage(leer, new Date("2026-12-03T10:00:00Z"));
  assert.deepEqual(tage.map((t) => t.kurz), ["Do", "Fr", "Mo", "Di", "Mi"]);
  assert.equal(tage[0].heute, true);
});

test("fuenfWerktage: am Samstag ab Montag", () => {
  const tage = fuenfWerktage(leer, new Date("2026-12-05T10:00:00Z"));
  assert.equal(tage[0].kurz, "Mo");
  assert.equal(tage[0].datum, "2026-12-07");
});

test("bandOben, jetztImBand, zeitSpanne", () => {
  assert.deepEqual(bandOben(10, 11.5), { oben: 16.67, hoehe: 12.5 });
  assert.deepEqual(bandOben(23, 23.5), { oben: 94, hoehe: 6 });
  assert.equal(jetztImBand(14), 0.5);
  assert.equal(jetztImBand(21), null);
  assert.equal(zeitSpanne(8.25, 9.75), "08:15 bis 09:45");
});
